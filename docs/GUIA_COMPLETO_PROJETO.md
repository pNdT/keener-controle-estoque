# Guia Completo do Projeto — Sistema de Controle de Estoque Keener

Este documento reúne a visão completa do sistema de controle de estoque da **Keener**, explicando **o porquê** de cada decisão técnica, a arquitetura das 3 áreas principais (**Autenticação**, **Produtos** e **Estoque**), o papel de cada arquivo criado e como testar tudo localmente.

---

## 1. Visão Geral da Arquitetura

```text
React + React Router DOM (Vite :5173)
        │  HTTP + JSON + JWT (Bearer) + Proxy /api
        ▼
Node.js + Express (:3333)
        │  Validação (Zod) + Hash (bcryptjs) + Transações ($transaction)
        ▼
Prisma ORM (v6.19.3)
        │  Queries tipadas + Migrations + CHECKs + Foreign Keys
        ▼
MySQL 8.4 LTS (Docker :3306 — banco: inventory_management)
```

### Por que essas escolhas?
- **MySQL 8.4 LTS (`InnoDB`, `utf8mb4`, `utf8mb4_0900_ai_ci`, UTC `+00:00`)**:
  - `InnoDB` garante transações ACID e chaves estrangeiras reais (`ON DELETE RESTRICT`), essenciais para nunca perder histórico de movimentações nem corromper saldos de estoque.
  - `utf8mb4` + `utf8mb4_0900_ai_ci` suportam integralmente acentuação em português e tornam comparações de texto/e-mail *case-insensitive* e *accent-insensitive* no banco.
  - `default-time-zone = '+00:00'` garante armazenamento padronizado em UTC sem depender da tabela de fusos do sistema operacional dentro do container.
  - `INT UNSIGNED` em IDs e quantidades impede identificadores ou saldos negativos no nível de tipo da coluna.
  - `DATETIME(3)` preserva dia, mês, ano, hora e milissegundos.
  - `DECIMAL(12,2)` evita erros de arredondamento de ponto flutuante em preços.
- **Prisma 6 (`6.19.3`)**:
  - Versão LTS estável com conector nativo para MySQL, sem necessidade de adaptadores externos, mantendo `schema.prisma` limpo e `prisma migrate dev` previsível.
- **Express + Zod + JWT + bcryptjs**:
  - `Zod` valida e normaliza todas as entradas antes de chegar ao banco.
  - `bcryptjs` (12 rounds) gera hashes seguros — senhas originais nunca são gravadas nem retornadas pela API.
  - `JWT` mantém a sessão stateless entre páginas do React e protege todas as rotas privadas via `authMiddleware`.

---

## 2. O Que Foi Feito em Cada Etapa

| Etapa | Arquivos Principais | Por que foi feito assim |
| :--- | :--- | :--- |
| **1 — Criar DB** | `docker-compose.yml`, `database/my.cnf`, `database/01_create_database.sql` | Sobe o MySQL 8.4 LTS em UTC com `InnoDB`, `utf8mb4` e `utf8mb4_0900_ai_ci`. Flags explícitas no `command:` do Docker evitam que permissões de *bind mount* no Windows façam o MySQL ignorar o `my.cnf`. |
| **2 — Configurar Prisma** | `backend/package.json`, `backend/.env`, `backend/prisma/schema.prisma` | Configura o Prisma Client e a `DATABASE_URL` apontando para `127.0.0.1:3306/inventory_management`. |
| **3 — Criar Models** | `backend/prisma/schema.prisma` | Modela `User` (`users`), `Product` (`products`), `Stock` (`stock`) e o enum `StockMovementType` (`ENTRADA`, `SAIDA`) com índices de busca (`name`, `sku`, `[productId, createdAt]`) e `ON DELETE RESTRICT`. |
| **4 — Executar Migration** | `backend/prisma/migrations/.../migration.sql` | Aplica o schema no MySQL ajustando explicitamente `ENGINE=InnoDB`, `COLLATE utf8mb4_0900_ai_ci` e adicionando `CHECK` constraints (`price > 0`, `quantity >= 0`, `stock.quantity > 0`). |
| **5 — Criar Seed** | `backend/prisma/seed.js` | Popula 2 usuários (com hash bcrypt) e 5 produtos em português de forma idempotente, onde o saldo de cada produto bate exatamente com a soma de suas movimentações em `stock`. |
| **6 — Testar e Validar DB** | `backend/scripts/validate-db.js` | Executa testes automatizados contra o MySQL validando engine, collation, tipos de coluna, hashes, reconciliação de saldos e 11 testes negativos (e-mail/SKU duplicados, `CHECK`s e `FK`s). |
| **7 — Estruturar Backend** | `backend/src/app.js`, `src/server.js`, `src/config/env.js`, `src/middlewares/errorHandler.js` | Inicializa Express com `helmet`, `cors`, parser JSON, tratamento centralizado de erros e *graceful shutdown*. |
| **8 — Conectar Backend ao DB** | `backend/src/controllers/*`, `src/routes/*`, `src/validators/*`, `src/middlewares/auth.middleware.js`, `backend/scripts/test-api.js` | Implementa as rotas REST de Autenticação (com log de auditoria `AUDITORIA_CADASTRO_USUARIO`), Produtos (busca, paginação, edição completa com verificação de linhas afetadas) e Estoque (transação atômica com decremento condicional `quantity >= requested`). |
| **9 — Frontend React** | `frontend/src/*` | Interface completa em português com React Router DOM (`PrivateRoute`/`PublicOnlyRoute`), persistência de sessão via `/api/auth/me`, CRUD de produtos com busca/paginação, movimentações `ENTRADA`/`SAIDA` e histórico por produto. |

*(Consulte também os guias detalhados linha por linha na pasta `docs/01-...` até `docs/09-...`.)*

---

## 3. Como Usar e Testar Quando Chegar em Casa

### Pré-requisitos
1. **Banco MySQL 8.4 (`keener_mysql`)**: já configurado no Docker (`docker compose up -d`).
2. **Backend (`http://localhost:3333`)**:
   ```powershell
   cd backend
   npm run dev
   ```
3. **Frontend (`http://localhost:5173`)**:
   ```powershell
   cd frontend
   npm run dev
   ```

### Credenciais de Teste (Seed)
- **Administrador:** `admin@keener.com.br` / `Keener@2026!`
- **Operador:** `operador@keener.com.br` / `Estoque@2026!`

### Scripts de Verificação Automatizada
No diretório `backend/`:
- `npm run db:validate` — Valida estrutura, tipos, constraints `CHECK`/`FK` e consistência do banco.
- `npm run api:test` — Executa testes ponta a ponta da API REST contra o MySQL real.
- `npm run build` (em `frontend/`) — Gera e valida o bundle de produção do React.

---

## 4. Lembrete de Segurança para Produção (Próximos Passos)

O sistema já conta com `helmet`, `cors` restrito, validação `Zod`, queries parametrizadas do Prisma (proteção contra SQL Injection), escape automático do React (XSS), `bcryptjs` (12 rounds) e JWT. Quando formos endurecer para produção, implementar:

- **Rate Limiter (`express-rate-limit`)**: Limitar tentativas por IP em `/api/auth/login`, `/api/auth/register` e rotas gerais da API contra força bruta e spam.
- **Anti-Spam no Cadastro**: Validação mais rígida de domínio/e-mail, bloqueio de cadastros em rajada (rate limit específico) e, se necessário, verificação de e-mail ou CAPTCHA.
- **Proteção contra Scripts (XSS / Injeção)**: Configurar `Content-Security-Policy` (CSP) explícita no `helmet`, sanitizar/rejeitar tags HTML em campos de texto (`name`, `description`) no Zod e considerar JWT em cookie `HttpOnly; Secure; SameSite=Strict`.
- **Segredos e Logs**: Gerar `JWT_SECRET` forte de produção (256+ bits), desativar logs detalhados (`NODE_ENV=production`) e persistir eventos de auditoria (`AUDITORIA_CADASTRO_USUARIO`) em arquivo ou tabela dedicada.
