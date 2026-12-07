# Etapa 6 — Teste e Validação do Banco de Dados (`TEST AND VALIDATE DB`)

Este documento explica linha por linha o script `backend/scripts/validate-db.js` criado na **Etapa 6 (6 - TEST AND VALIDATE DB)** para validar todas as regras estruturais e de integridade do banco `inventory_management` em MySQL 8.4 LTS.

> **Escopo desta etapa:** Executar verificações automatizadas contra o banco de dados real (configurações do servidor, tipos de colunas, consistência do seed e testes negativos de unicidade, `CHECK` constraints e chaves estrangeiras). A estruturação do Express será iniciada apenas na **Etapa 7**.

---

## 1. Script `backend/scripts/validate-db.js`

| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1–3 | `require('node:assert/strict')`, `@prisma/client`, `bcryptjs` | Importa asserções nativas do Node.js, o `PrismaClient` e `bcryptjs` para validar os hashes das senhas do seed. |
| 7–16 | `async function expectError(label, fn)` | Função auxiliar para testes negativos: executa uma operação inválida e exige que o MySQL/Prisma rejeite a operação; se não rejeitar, falha a validação. |
| 21–37 | Consulta em `information_schema.SCHEMATA` | Verifica se `inventory_management` está configurado com `utf8mb4`, `utf8mb4_0900_ai_ci`, timezone global `+00:00` (UTC) e engine padrão `InnoDB`. |
| 40–52 | Consulta em `information_schema.TABLES` | Confirma que as tabelas `users`, `products` e `stock` usam `InnoDB` e `utf8mb4_0900_ai_ci`. |
| 55–72 | Consulta em `information_schema.COLUMNS` | Valida coluna por coluna os tipos exatos exigidos: `int unsigned` para IDs/quantidades, `datetime(3)` para timestamps, `decimal(12,2)` para `products.price` e `enum('ENTRADA','SAIDA')` para `stock.type`. |
| 75–84 | Validação de usuários e `bcrypt.compare` | Confirma que todas as senhas salvas seguem o formato de hash bcrypt (`$2a$` / `$2b$` / `$2y$`) e que a senha de teste confere via `bcrypt.compare`. |
| 87–99 | Reconciliação `products.quantity` vs `stock` | Recalcula `ENTRADA - SAIDA` a partir do histórico de cada produto e comprova que o saldo em `products.quantity` bate 100% com o log. |
| 102–158 | Bateria de 11 testes negativos (`expectError`) | Comprova que o MySQL bloqueia: e-mail duplicado (exato e case-insensitive), SKU duplicado, preço `0` ou negativo (`CHECK`), quantidade negativa (`INT UNSIGNED`), movimentação com quantidade `0` (`CHECK`), `productId`/`userId` inexistentes (`FOREIGN KEY`) e exclusão de produto/usuário com histórico (`ON DELETE RESTRICT`). |
| 163–170 | `main().catch(...).finally(...)` | Encerra o processo com código `1` se qualquer asserção falhar e fecha a conexão do Prisma ao final. |

---

## 2. Alteração em `backend/package.json`

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 11 | `"db:validate": "node scripts/validate-db.js"` | Adiciona o comando `npm run db:validate` para reexecutar a suíte de validação do banco sempre que necessário. |
