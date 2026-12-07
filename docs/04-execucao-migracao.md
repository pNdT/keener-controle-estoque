# Etapa 4 — Execução da Migration (`EXE MIGRATION`)

Este documento explica linha por linha o arquivo `backend/prisma/migrations/20261127001854_init_inventory_schema/migration.sql` gerado e customizado na **Etapa 4 (4 - EXE MIGRATION)** do sistema de controle de estoque da **Keener**.

> **Escopo desta etapa:** Gerar a migration inicial com `prisma migrate dev --name init_inventory_schema --create-only`, ajustar explicitamente `ENGINE=InnoDB` e `COLLATE utf8mb4_0900_ai_ci` (pois o Prisma usa `utf8mb4_unicode_ci` por padrão no MySQL), adicionar as restrições `CHECK` no nível do MySQL e aplicar a migration com `prisma migrate dev`.

---

## 1. Tabela `users` (`migration.sql`, linhas 1–12)

| Linha | SQL | Explicação e Motivo |
| :--- | :--- | :--- |
| 1 | `-- CreateTable` | Comentário padrão do Prisma identificando a criação da tabela. |
| 2 | `CREATE TABLE \`users\` (` | Cria a tabela de usuários no banco `inventory_management`. |
| 3 | `\`id\` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,` | Chave primária numérica sem sinal (`INT UNSIGNED`), autoincremental. |
| 4 | `\`name\` VARCHAR(120) NOT NULL,` | Nome obrigatório do usuário, até 120 caracteres. |
| 5 | `\`email\` VARCHAR(255) NOT NULL,` | E-mail obrigatório do usuário. |
| 6 | `\`password_hash\` VARCHAR(255) NOT NULL,` | Armazena apenas o hash criptográfico da senha (nunca texto puro). |
| 7 | `\`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),` | Data e hora de criação em UTC com precisão de milissegundos (`DATETIME(3)`). |
| 8 | `\`updated_at\` DATETIME(3) NOT NULL,` | Data e hora da última atualização (`DATETIME(3)`). |
| 10 | `UNIQUE INDEX \`users_email_key\`(\`email\`),` | Garante unicidade de e-mail no banco (com `utf8mb4_0900_ai_ci`, impede duplicidade independente de maiúsculas/minúsculas). |
| 11 | `PRIMARY KEY (\`id\`)` | Define `id` como chave primária da tabela. |
| 12 | `) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;` | Força o motor `InnoDB`, charset `utf8mb4` e collation `utf8mb4_0900_ai_ci` exigidos para o projeto. |

---

## 2. Tabela `products` (`migration.sql`, linhas 14–28)

| Linha | SQL | Explicação e Motivo |
| :--- | :--- | :--- |
| 15 | `CREATE TABLE \`products\` (` | Cria a tabela de produtos. |
| 16 | `\`id\` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,` | Chave primária `INT UNSIGNED` autoincremental. |
| 17 | `\`name\` VARCHAR(150) NOT NULL,` | Nome obrigatório do produto. |
| 18 | `\`sku\` VARCHAR(64) NOT NULL,` | Código SKU obrigatório do produto. |
| 19 | `\`description\` TEXT NULL,` | Descrição opcional (`NULL` permitido). |
| 20 | `\`price\` DECIMAL(12, 2) NOT NULL,` | Preço unitário exato com 12 dígitos totais e 2 casas decimais. |
| 21 | `\`quantity\` INTEGER UNSIGNED NOT NULL DEFAULT 0,` | Quantidade em estoque (`INT UNSIGNED`, padrão `0`, não aceita negativos). |
| 22 | `\`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),` | Data/hora de criação em UTC (`DATETIME(3)`). |
| 23 | `\`updated_at\` DATETIME(3) NOT NULL,` | Data/hora de atualização em UTC (`DATETIME(3)`). |
| 25 | `UNIQUE INDEX \`products_sku_key\`(\`sku\`),` | Impede SKUs duplicados e acelera buscas por SKU. |
| 26 | `INDEX \`products_name_idx\`(\`name\`),` | Índice para acelerar buscas por nome do produto. |
| 27 | `PRIMARY KEY (\`id\`)` | Define `id` como chave primária. |
| 28 | `) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;` | Garante `InnoDB`, `utf8mb4` e `utf8mb4_0900_ai_ci`. |

---

## 3. Tabela `stock` (`migration.sql`, linhas 30–43)

| Linha | SQL | Explicação e Motivo |
| :--- | :--- | :--- |
| 31 | `CREATE TABLE \`stock\` (` | Cria a tabela de log/histórico de movimentações de estoque. |
| 32 | `\`id\` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,` | Chave primária `INT UNSIGNED` autoincremental. |
| 33 | `\`product_id\` INTEGER UNSIGNED NOT NULL,` | Identificador do produto movimentado (`INT UNSIGNED`). |
| 34 | `\`user_id\` INTEGER UNSIGNED NOT NULL,` | Identificador do usuário responsável pela ação (`INT UNSIGNED`). |
| 35 | `\`type\` ENUM('ENTRADA', 'SAIDA') NOT NULL,` | Tipo da movimentação restrito no MySQL a `'ENTRADA'` ou `'SAIDA'`. |
| 36 | `\`quantity\` INTEGER UNSIGNED NOT NULL,` | Quantidade movimentada (`INT UNSIGNED`). |
| 37 | `\`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),` | Dia, mês, ano e hora exatos da movimentação em UTC (`DATETIME(3)`). |
| 39 | `INDEX \`stock_product_id_created_at_idx\`(\`product_id\`, \`created_at\`),` | Otimiza a consulta do histórico cronológico por produto. |
| 40 | `INDEX \`stock_user_id_created_at_idx\`(\`user_id\`, \`created_at\`),` | Otimiza a consulta de auditoria por usuário. |
| 41 | `INDEX \`stock_type_idx\`(\`type\`),` | Otimiza filtros por tipo (`ENTRADA` / `SAIDA`). |
| 42 | `PRIMARY KEY (\`id\`)` | Define `id` como chave primária. |
| 43 | `) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;` | Garante `InnoDB`, `utf8mb4` e `utf8mb4_0900_ai_ci`. |

---

## 4. Chaves Estrangeiras (`migration.sql`, linhas 45–49)

| Linha | SQL | Explicação e Motivo |
| :--- | :--- | :--- |
| 46 | `ALTER TABLE \`stock\` ADD CONSTRAINT \`stock_product_id_fkey\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE;` | Garante que o produto exista ao registrar movimentação e impede exclusão silenciosa de produtos com histórico (`RESTRICT`). |
| 49 | `ALTER TABLE \`stock\` ADD CONSTRAINT \`stock_user_id_fkey\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE;` | Garante que o usuário responsável exista e preserva a trilha de auditoria (`RESTRICT`). |

---

## 5. Restrições `CHECK` no MySQL (`migration.sql`, linhas 51–57)

| Linha | SQL | Explicação e Motivo |
| :--- | :--- | :--- |
| 52–54 | `ALTER TABLE \`products\` ADD CONSTRAINT \`chk_products_price_positive\` CHECK (\`price\` > 0), ADD CONSTRAINT \`chk_products_quantity_non_negative\` CHECK (\`quantity\` >= 0);` | Garante diretamente no MySQL que nenhum produto tenha preço menor ou igual a zero (`price > 0`) nem quantidade negativa (`quantity >= 0`). |
| 56–57 | `ALTER TABLE \`stock\` ADD CONSTRAINT \`chk_stock_quantity_positive\` CHECK (\`quantity\` > 0);` | Garante diretamente no MySQL que toda entrada ou saída de estoque movimente uma quantidade estritamente maior que zero (`quantity > 0`). |
