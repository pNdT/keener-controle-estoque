# Etapa 3 — Criação dos Models (`CREATE MODELS`)

Este documento explica linha por linha os models e enums adicionados em `backend/prisma/schema.prisma` na **Etapa 3 (3 - CREATE MODELS)** do sistema de controle de estoque da **Keener**.

> **Escopo desta etapa:** Definir os modelos de dados (`User`, `Product`, `Stock`) e o enum `StockMovementType` no Prisma Schema. As migrações SQL no banco `inventory_management` serão geradas e executadas apenas na **Etapa 4 (`EXE MIGRATION`)**.

---

## 1. Enum `StockMovementType` (`backend/prisma/schema.prisma`, linhas 12–15)

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 12 | `enum StockMovementType {` | Define um tipo enumerado para restringir as ações de movimentação de estoque apenas aos valores permitidos no MySQL (`ENUM`). |
| 13 | `ENTRADA` | Representa entrada de estoque (aumenta a quantidade disponível do produto). Nomeado em português conforme regra do projeto. |
| 14 | `SAIDA` | Representa saída de estoque (diminui a quantidade disponível do produto, respeitando o saldo existente). |

---

## 2. Model `User` → tabela `users` (linhas 17–28)

| Linha | Campo / Diretiva | Explicação e Motivo |
| :--- | :--- | :--- |
| 17 | `model User {` | Modelo que representa os usuários autenticados do sistema. |
| 18 | `id Int @id @default(autoincrement()) @db.UnsignedInt` | Chave primária (`PRIMARY KEY`) autoincremental com tipo `INT UNSIGNED` no MySQL, conforme exigido pelas regras de identificadores. |
| 19 | `name String @db.VarChar(120)` | Nome do usuário (`VARCHAR(120)`). |
| 20 | `email String @unique @db.VarChar(255)` | E-mail único (`UNIQUE INDEX`). Combinado com a collation `utf8mb4_0900_ai_ci`, impede duplicidade de e-mails mesmo com diferenças de maiúsculas/minúsculas. |
| 21 | `passwordHash String @map("password_hash") @db.VarChar(255)` | Armazena exclusivamente o **hash** criptográfico da senha (nunca a senha em texto puro). Mapeado para `password_hash` no banco. |
| 22 | `createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)` | Data e hora de criação em **UTC** com precisão de milissegundos (`DATETIME(3)`). |
| 23 | `updatedAt DateTime @updatedAt @map("updated_at") @db.DateTime(3)` | Atualizado automaticamente pelo Prisma sempre que o registro do usuário for modificado (`DATETIME(3)`). |
| 25 | `stockMovements Stock[]` | Relação 1:N no Prisma ligando o usuário às movimentações de estoque que ele executou. |
| 27 | `@@map("users")` | Mapeia o model `User` para a tabela `users` em minúsculas no MySQL (evita problemas de sensibilidade a maiúsculas entre Windows e Linux). |

---

## 3. Model `Product` → tabela `products` (linhas 30–44)

| Linha | Campo / Diretiva | Explicação e Motivo |
| :--- | :--- | :--- |
| 30 | `model Product {` | Modelo que representa os produtos cadastrados no estoque. |
| 31 | `id Int @id @default(autoincrement()) @db.UnsignedInt` | Chave primária `INT UNSIGNED` autoincremental. |
| 32 | `name String @db.VarChar(150)` | Nome do produto (`VARCHAR(150)`). |
| 33 | `sku String @unique @db.VarChar(64)` | Código SKU único (`UNIQUE INDEX`), garantindo que não existam dois produtos com o mesmo SKU e otimizando buscas por SKU. |
| 34 | `description String? @db.Text` | Descrição opcional (`?` = aceita `NULL`) usando `TEXT` para comportar descrições mais longas. |
| 35 | `price Decimal @db.Decimal(12, 2)` | Preço unitário com precisão exata `DECIMAL(12,2)` (até 10 dígitos inteiros e 2 casas decimais, evitando erros de ponto flutuante). |
| 36 | `quantity Int @default(0) @db.UnsignedInt` | Quantidade atual em estoque. Começa em `0` por padrão e usa `INT UNSIGNED`, impedindo valores negativos no nível do tipo da coluna. |
| 37 | `createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)` | Data/hora de criação em UTC (`DATETIME(3)`). |
| 38 | `updatedAt DateTime @updatedAt @map("updated_at") @db.DateTime(3)` | Data/hora da última atualização em UTC (`DATETIME(3)`), mantendo o registro sempre atualizado. |
| 40 | `stockMovements Stock[]` | Relação 1:N com o histórico de movimentações (`Stock`) deste produto. |
| 42 | `@@index([name])` | Índice no campo `name` para acelerar buscas por nome de produto (junto ao índice único de `sku`). |
| 43 | `@@map("products")` | Mapeia o model `Product` para a tabela `products` no MySQL. |

---

## 4. Model `Stock` → tabela `stock` (linhas 46–61)

| Linha | Campo / Diretiva | Explicação e Motivo |
| :--- | :--- | :--- |
| 46 | `model Stock {` | Modelo que registra o histórico/log de todas as entradas e saídas de estoque. |
| 47 | `id Int @id @default(autoincrement()) @db.UnsignedInt` | Chave primária `INT UNSIGNED` autoincremental. |
| 48 | `productId Int @map("product_id") @db.UnsignedInt` | Chave estrangeira (`INT UNSIGNED`) apontando para o produto movimentado (`products.id`). |
| 49 | `userId Int @map("user_id") @db.UnsignedInt` | Chave estrangeira (`INT UNSIGNED`) apontando para o usuário responsável pela ação (`users.id`). |
| 50 | `type StockMovementType` | Tipo da ação (`ENTRADA` ou `SAIDA`). |
| 51 | `quantity Int @db.UnsignedInt` | Quantidade movimentada (`INT UNSIGNED`). |
| 52 | `createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)` | Registra dia, mês, ano e hora exatos da movimentação em UTC (`DATETIME(3)`). |
| 54 | `product Product @relation(..., onDelete: Restrict, onUpdate: Cascade)` | Chave estrangeira garantindo integridade referencial: o produto deve existir e não pode ser apagado silenciosamente enquanto possuir histórico de estoque (`Restrict`). |
| 55 | `user User @relation(..., onDelete: Restrict, onUpdate: Cascade)` | Chave estrangeira garantindo que o usuário responsável exista e preservando o histórico de auditoria (`Restrict`). |
| 57 | `@@index([productId, createdAt])` | Índice composto para consultar rapidamente o log de movimentações de um produto específico em ordem cronológica. |
| 58 | `@@index([userId, createdAt])` | Índice composto para consultar ações realizadas por um usuário ao longo do tempo. |
| 59 | `@@index([type])` | Índice para filtrar movimentações por tipo (`ENTRADA` ou `SAIDA`). |
| 60 | `@@map("stock")` | Mapeia o model `Stock` para a tabela `stock` no MySQL. |

---

## 5. Observação para a Etapa 4 (`EXE MIGRATION`)

O Prisma Schema não possui sintaxe declarativa nativa para `CHECK` constraints do MySQL. Por isso, na **Etapa 4**, ao gerar a migration SQL (`prisma migrate dev --create-only`), incluiremos nela as restrições `CHECK` no MySQL para garantir no banco que:
- `products.price > 0`
- `products.quantity >= 0`
- `stock.quantity > 0`
