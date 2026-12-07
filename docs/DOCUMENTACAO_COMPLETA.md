# Sistema de Controle de Estoque — Keener

Projeto de controle de estoque para varejo desenvolvido para a **Keener**. Toda a arquitetura, regras de negócio, escolha de tecnologias, modelagem do banco e ordem das etapas foram definidas por mim, e a implementação foi executada passo a passo com o auxílio do **Antigravity** seguindo essas especificações.

---

## Como o sistema funciona

O sistema é dividido em três áreas principais:

1. **Autenticação**
   - Cadastro de conta com nome, e-mail e senha (com log de auditoria no registro e bloqueio de e-mails duplicados).
   - Login e logout usando **JWT**, mantendo o usuário conectado enquanto navega.
   - Rotas protegidas tanto no backend quanto no frontend: sem login válido, ninguém acessa produtos ou estoque.
   - Senhas sempre salvas como hash (`bcryptjs` com 12 rounds) — nunca em texto puro.

2. **Produtos**
   - Cadastro com `nome`, `sku` (único), `descrição` (opcional), `preço` (`> 0`) e `quantidade` (`>= 0`).
   - Listagem com busca por nome ou SKU e paginação.
   - Edição completa de todos os campos e exclusão (bloqueada se o produto já tiver histórico de movimentação, para não perder auditoria).

3. **Estoque**
   - Registro de ações de **ENTRADA** (soma no estoque) e **SAÍDA** (subtrai do estoque).
   - Toda movimentação salva qual produto foi mexido, o tipo, a quantidade, a data/hora exata e o usuário responsável.
   - Não permite dar saída maior do que o saldo disponível (validado no frontend, na API e com atualização condicional atômica no banco).
   - Consulta de histórico geral ou filtrado por produto.

---

## Decisões técnicas e etapas da construção

### 1. Banco de Dados (`docker-compose.yml`, `database/`)
- **MySQL 8.4 LTS** rodando em Docker (`keener_mysql`) com `InnoDB`, `utf8mb4` e `utf8mb4_0900_ai_ci`.
  - `InnoDB` foi definido para garantir transações ACID e chaves estrangeiras reais.
  - `utf8mb4_0900_ai_ci` garante suporte completo a acentos em português e impede e-mails duplicados mesmo com diferença de maiúsculas/minúsculas.
  - O fuso horário foi fixado em **UTC (`+00:00`)** direto no `command` do Docker para não depender de tabelas de timezone do sistema e evitar que permissões do Windows façam o MySQL ignorar o `my.cnf`.

### 2. Prisma, Models e Migration (`backend/prisma/`)
- Foi utilizado o **Prisma 6** (`6.19.3`) pela estabilidade com MySQL sem necessidade de adaptadores extras.
- Modelagem das três tabelas (`users`, `products`, `stock`) com `INT UNSIGNED` nos IDs/quantidades, `DATETIME(3)` nas datas e `DECIMAL(12,2)` nos preços para evitar erro de arredondamento.
- Como o Prisma usa `utf8mb4_unicode_ci` por padrão e não gera `CHECK` constraints sozinho, a migration foi criada com `--create-only` e ajustada para `utf8mb4_0900_ai_ci`, `ENGINE=InnoDB` e `CHECK (price > 0)`, `CHECK (quantity >= 0)` e `CHECK (stock.quantity > 0)` direto no MySQL.
- Nas relações da tabela `stock`, foi usado `ON DELETE RESTRICT` para garantir que produto e usuário existam e que o histórico nunca seja apagado por acidente.

### 3. Seed e Validação do Banco (`backend/prisma/seed.js`, `backend/scripts/validate-db.js`)
- Seed idempotente em português com 2 usuários (`admin@keener.com.br` e `operador@keener.com.br`) e 5 produtos cujos saldos batem exatamente com a soma das entradas e saídas na tabela `stock`.
- Script de validação (`npm run db:validate`) que confere tipos de colunas, hashes bcrypt e testa 11 cenários negativos (e-mail duplicado, SKU duplicado, preço zero/negativo, saldo negativo, FK inválida e delete bloqueado).

### 4. Backend em Node.js + Express (`backend/src/`)
- Estruturado em `config`, `validators`, `middlewares`, `controllers` e `routes`.
- **Validação com Zod** em todas as entradas e **transações (`$transaction`)** na criação de produtos e movimentações de estoque.
- Nas saídas de estoque, foi usado `updateMany` com `where: { id, quantity: { gte: quantity } }` checando se 1 linha foi realmente afetada — assim mesmo duas requisições simultâneas não conseguem deixar o estoque negativo.
- **Segurança:** além de `helmet` (com CSP restrita) e `cors` limitado ao frontend, foram adicionados `express-rate-limit` (limite geral na API, limite de tentativas falhas no login e anti-spam no cadastro), campo honeypot no registro e bloqueio de tags HTML/scripts nos textos.
- A API roda na porta **3333** para não conflitar com outros serviços locais na `3001`.
- Testes ponta a ponta (`npm run api:test`) cobrindo tudo contra o MySQL real.

### 5. Frontend em React (`frontend/src/`)
- Construído com **React + Vite + React Router DOM**, todo em português (`pt-BR`).
- `AuthContext` guarda o token JWT e valida a sessão em `GET /api/auth/me` ao recarregar a página.
- `PrivateRoute` e `PublicOnlyRoute` impedem acesso a páginas restritas sem login.
- Proxy no `vite.config.js` redireciona `/api` para `http://127.0.0.1:3333`.

---

## Como rodar localmente

1. **Subir o banco:**
   ```powershell
   docker compose up -d
   ```

2. **Rodar o backend (`http://localhost:3333`):**
   ```powershell
   cd backend
   npm install
   npx prisma migrate dev
   npx prisma db seed
   npm run dev
   ```

3. **Rodar o frontend (`http://localhost:5173`):**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

### Acesso de teste (seed)
- **Admin:** `admin@keener.com.br` / `Keener@2026!`
- **Operador:** `operador@keener.com.br` / `Estoque@2026!`

### Scripts de teste (dentro de `backend/`)
- `npm run db:validate` — valida estrutura e constraints no MySQL.
- `npm run api:test` — testa autenticação, produtos, estoque e segurança na API.
