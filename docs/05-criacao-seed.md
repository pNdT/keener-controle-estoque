# Etapa 5 — Criação do Seed (`CREATE SEED`)

Este documento explica linha por linha os arquivos configurados e criados na **Etapa 5 (5 - CREATE SEED)** do sistema de controle de estoque da **Keener**.

> **Escopo desta etapa:** Configurar o comando de seed do Prisma em `backend/package.json` e criar o script idempotente `backend/prisma/seed.js` com dados iniciais em português (usuários com senha em hash bcrypt, produtos de varejo e movimentações de estoque consistentes). Os testes completos de validação do banco serão feitos na **Etapa 6 (`TEST AND VALIDATE DB`)**.

---

## 1. Alteração em `backend/package.json`

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 9 | `"prisma:seed": "prisma db seed",` | Adiciona um script npm conveniente para executar o seed do banco. |
| 12–14 | `"prisma": { "seed": "node prisma/seed.js" },` | Informa ao Prisma CLI qual comando executar quando `npx prisma db seed` for chamado. |

---

## 2. Arquivo `backend/prisma/seed.js`

| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1–2 | `require('@prisma/client')` e `require('bcryptjs')` | Importa o `PrismaClient`, o enum `StockMovementType` (`ENTRADA` / `SAIDA`) e a biblioteca `bcryptjs` para gerar hashes seguros de senha. |
| 4 | `const prisma = new PrismaClient();` | Instancia o cliente Prisma conectado ao banco `inventory_management`. |
| 6 | `const SALT_ROUNDS = 12;` | Define o fator de custo do bcrypt (`12` rounds), equilibrando segurança forte contra força bruta e desempenho. |
| 8–9 | `async function main() { console.log(...); }` | Função principal assíncrona do seed, com log em português. |
| 11–12 | `bcrypt.hash(..., SALT_ROUNDS)` | Gera os hashes criptográficos das senhas antes de gravar no banco; a senha original em texto puro **nunca** é salva no MySQL. |
| 14–32 | `prisma.user.upsert(...)` | Cria os usuários iniciais (`admin@keener.com.br` e `operador@keener.com.br`) de forma idempotente: se o e-mail já existir, não duplica nem falha. |
| 34–81 | `const productsSeed = [...]` | Define 5 produtos de varejo em português com SKUs únicos (`KEE-*`), preços positivos (`DECIMAL(12,2)`), descrição opcional (incluindo `null` no `KEE-BON-005`) e histórico de entradas/saídas. |
| 83–115 | `await prisma.$transaction(async (tx) => { ... })` | Executa o cadastro dos produtos e suas movimentações dentro de uma única transação ACID. Se qualquer etapa falhar, tudo é revertido. |
| 85–91 | `findUnique({ where: { sku: item.sku } })` | Garante idempotência: se o SKU já existir, pula o produto para evitar duplicação de movimentações caso o seed seja executado novamente. |
| 93–97 | `item.movements.reduce(...)` | Calcula o saldo final do produto somando `ENTRADA` e subtraindo `SAIDA`, garantindo que `products.quantity` bata exatamente com o log da tabela `stock`. |
| 99–107 | `tx.product.create(...)` | Insere o produto já com a quantidade consolidada. |
| 109–116 | `tx.stock.createMany(...)` | Registra todas as ações (`ENTRADA` / `SAIDA`), quantidades, `productId` e `userId` responsável na tabela `stock`. |
| 122–129 | `main().catch(...).finally(...)` | Captura eventuais erros, encerra o processo com código `1` em caso de falha e fecha a conexão (`$disconnect()`) ao final. |
