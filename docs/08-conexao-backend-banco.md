# Etapa 8 — Conexão do Backend ao Banco de Dados (`CONNECT BACKEND TO DB`)

Este documento explica os arquivos criados e atualizados na **Etapa 8 (8 - CONNECT BACKEND TO DB)** do sistema de controle de estoque da **Keener**, conectando o Express ao MySQL 8.4 LTS via Prisma ORM.

> **Escopo desta etapa:** Implementar as 3 áreas da API REST (**Autenticação**, **Produtos** e **Estoque**), proteger todas as rotas privadas com JWT, validar todas as entradas com Zod, auditar cadastros e garantir transações atômicas no MySQL. O frontend React será desenvolvido apenas na etapa final.

---

## 1. Conexão Prisma e Health Check

- **`backend/src/config/prisma.js`**: Instancia um singleton de `PrismaClient` compartilhado por toda a aplicação.
- **`backend/src/server.js`**: Atualiza o *graceful shutdown* (`SIGINT`/`SIGTERM`) para executar `await prisma.$disconnect()` antes de encerrar o processo.
- **`backend/src/routes/health.routes.js`**: Executa `SELECT 1` via `prisma.$queryRaw` para comprovar que a API e o MySQL estão conectados (`banco: "conectado"`).
- **`backend/src/middlewares/errorHandler.js`**: Passa a tratar erros conhecidos do Prisma (`P2002` → `409` duplicidade, `P2025` → `404` não encontrado, `P2003` → `409` integridade referencial).

---

## 2. Área 1 — Autenticação (`/api/auth`)

- **`backend/src/validators/auth.validator.js`**: Valida `name`, `email` (normalizado com `trim().toLowerCase()`) e `password` (mínimo 6 caracteres no cadastro).
- **`backend/src/middlewares/auth.middleware.js`**:
  - Extrai o token `Bearer` do cabeçalho `Authorization`.
  - Valida assinatura e expiração via `jwt.verify(token, env.jwtSecret)`.
  - Consulta o usuário no banco (`prisma.user.findUnique`) garantindo que ele ainda exista e anexando `req.user` sem expor `passwordHash`.
- **`backend/src/controllers/auth.controller.js`**:
  - `POST /api/auth/register`: Verifica duplicidade de e-mail, gera hash bcrypt (`12` rounds), nunca salva nem retorna a senha em texto puro, registra log estruturado de auditoria (`AUDITORIA_CADASTRO_USUARIO` com `timestampUtc`, `email`, `status`, `ip`, `userAgent`) e retorna o JWT.
  - `POST /api/auth/login`: Compara a senha com `bcrypt.compare` e retorna o JWT válido por `8h`.
  - `GET /api/auth/me` (protegida): Retorna os dados do usuário autenticado para manter a sessão ativa durante a navegação no frontend.
  - `POST /api/auth/logout` (protegida): Confirma o encerramento da sessão.

---

## 3. Área 2 — Produtos (`/api/products`, todas protegidas por JWT)

- **`backend/src/validators/product.validator.js`**: Valida IDs inteiros positivos, `name`, `sku`, `description` (opcional/nullable), `price > 0`, `quantity >= 0`, além de `search`, `page` e `limit` para listagem.
- **`backend/src/controllers/product.controller.js`**:
  - `GET /api/products`: Lista produtos com busca por `name` ou `sku` e paginação (`dados` + `paginacao`).
  - `GET /api/products/:id`: Consulta um produto específico.
  - `POST /api/products`: Verifica unicidade do `sku`, valida existência do usuário responsável e, em transação (`$transaction`), cria o produto; se `quantity > 0`, registra também a `ENTRADA` inicial em `stock`.
  - `PUT` / `PATCH /api/products/:id`: Permite editar qualquer campo (`name`, `sku`, `description`, `price`, `quantity`), valida que produto e usuário existem e confirma via `updateMany` que exatamente `1` linha foi atualizada (`affected.count === 1`).
  - `DELETE /api/products/:id`: Exclui produto quando não possui histórico em `stock`; caso possua (`P2003`), retorna `409` com mensagem clara em português.

---

## 4. Área 3 — Estoque (`/api/stocks`, todas protegidas por JWT)

- **`backend/src/validators/stock.validator.js`**: Valida `productId`, `type` (`ENTRADA` ou `SAIDA`), `quantity > 0` e filtros de consulta (`productId`, `userId`, `type`, `page`, `limit`).
- **`backend/src/controllers/stock.controller.js`**:
  - `POST /api/stocks`: Executa dentro de `prisma.$transaction`:
    1. Confirma que `user` e `product` existem no banco.
    2. Em `SAIDA`, executa atualização condicional atômica (`where: { id: productId, quantity: { gte: quantity } }`) e verifica `updated.count === 1`, impedindo saída maior que o saldo disponível mesmo sob concorrência (`422` se insuficiente).
    3. Em `ENTRADA`, incrementa o saldo e verifica `updated.count === 1`.
    4. Registra a movimentação na tabela `stock` com `productId`, `userId`, `type`, `quantity` e `createdAt` (UTC).
  - `GET /api/stocks`: Lista o histórico geral de movimentações com filtros e paginação.
  - `GET /api/stocks/product/:productId`: Consulta o log completo de movimentações de um produto específico em ordem cronológica decrescente.

---

## 5. Teste de Integração (`backend/scripts/test-api.js`)

Script executado com `npm run api:test` validando ponta a ponta contra o MySQL 8.4 real: health check com DB, bloqueio `401` sem token, cadastro com auditoria e bloqueio de e-mail duplicado (`409`), login/me/logout, CRUD de produtos com busca e paginação, movimentações `ENTRADA`/`SAIDA`, bloqueio de saída acima do saldo (`422`), consulta de log por produto e limpeza automática dos registros de teste.
