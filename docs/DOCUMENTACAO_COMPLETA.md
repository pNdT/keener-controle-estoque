# Documentação Completa — Sistema de Controle de Estoque Keener

Este arquivo reúne **toda a documentação do projeto** (Visão Geral + Etapas 1 a 10) em um único documento.

## Sumário

- [Guia Completo e Visão Geral](#visao-geral)
- [01-criacao-banco-de-dados](#etapa-1)
- [02-configuracao-prisma](#etapa-2)
- [03-criacao-modelos](#etapa-3)
- [04-execucao-migracao](#etapa-4)
- [05-criacao-seed](#etapa-5)
- [06-teste-validacao-banco](#etapa-6)
- [07-estrutura-backend-express](#etapa-7)
- [08-conexao-backend-banco](#etapa-8)
- [09-frontend-react](#etapa-9)
- [10-seguranca-aplicacao](#etapa-10)

---

<a id="visao-geral"></a>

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

---

<a id="etapa-1"></a>

# Etapa 1 — Criação do Banco de Dados (`inventory_management`)

Este documento explica linha por linha os arquivos criados na **Etapa 1 (1 - CREATE DB)** do sistema de controle de estoque da **Keener**, bem como as decisões técnicas adotadas para atender às regras definidas para o projeto.

> **Escopo desta etapa:** Apenas a criação e configuração do banco de dados `inventory_management` em **MySQL 8.4 LTS**. As tabelas serão criadas nas etapas seguintes por meio dos modelos e migrações do Prisma (Etapas 2, 3 e 4).

---

## 1. Arquivo `database/my.cnf`

Arquivo de configuração do servidor e dos clientes MySQL para garantir que todas as regras do banco (engine, charset, collation, fuso horário e integridade estrita) sejam aplicadas no nível do servidor.

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1 | `[mysqld]` | Inicia a seção de configurações do servidor MySQL (`mysqld`). |
| 2 | `default-storage-engine = InnoDB` | Define `InnoDB` como motor de armazenamento padrão. É obrigatório para suportar transações ACID, travas em nível de linha e chaves estrangeiras (`FOREIGN KEY`), garantindo que movimentações de estoque e produtos sejam atômicas e consistentes. |
| 3 | `character-set-server = utf8mb4` | Define `utf8mb4` como conjunto de caracteres padrão do servidor. Suporta integralmente acentuação do português (`á`, `ç`, `ã`, etc.) e qualquer caractere Unicode completo (4 bytes). |
| 4 | `collation-server = utf8mb4_0900_ai_ci` | Define a collation padrão do MySQL 8.4 para `utf8mb4`, com ordenação e comparação insensíveis a acento (`ai` = *accent-insensitive*) e a maiúsculas/minúsculas (`ci` = *case-insensitive*). Isso facilita buscas por nome e garante unicidade consistente de e-mails e SKUs. |
| 5 | `default-time-zone = '+00:00'` | Força o fuso horário global do servidor para **UTC** (`+00:00`). Usar `'+00:00'` em vez de `'UTC'` evita falhas de inicialização caso as tabelas de fuso horário do sistema operacional ainda não tenham sido importadas para o schema `mysql`. |
| 6 | `sql_mode = ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION` | Ativa o modo SQL estrito do MySQL 8.4: impede truncamento silencioso de textos/valores decimais, bloqueia datas inválidas (`0000-00-00`), rejeita divisão por zero e impede que o MySQL troque `InnoDB` por outro engine silenciosamente. |
| 8 | `[client]` | Inicia a seção aplicada a ferramentas clientes MySQL em geral. |
| 9 | `default-character-set = utf8mb4` | Garante que conexões de clientes usem `utf8mb4`, evitando corrupção de acentos em português durante conexões manuais ou scripts. |
| 11 | `[mysql]` | Inicia a seção específica para o cliente de linha de comando `mysql`. |
| 12 | `default-character-set = utf8mb4` | Garante que o terminal interativo `mysql` envie e exiba caracteres em `utf8mb4`. |

---

## 2. Arquivo `database/01_create_database.sql`

Script SQL idempotente responsável por criar o banco de dados `inventory_management` e confirmar suas configurações. Pode ser executado tanto automaticamente pelo container Docker quanto manualmente em uma instalação local do MySQL 8.4 LTS.

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1–2 | `-- Etapa 1...` | Comentários identificando a etapa e os parâmetros técnicos exigidos no projeto. |
| 4 | `SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;` | Garante que a sessão SQL atual interprete e envie strings no charset `utf8mb4` e collation `utf8mb4_0900_ai_ci`. |
| 5 | `SET SESSION time_zone = '+00:00';` | Garante que a sessão atual opere em UTC, alinhada ao padrão do servidor. |
| 6 | `SET SESSION default_storage_engine = InnoDB;` | Reforça o uso de `InnoDB` na sessão atual mesmo que o script seja rodado fora do Docker em um servidor com outro padrão. |
| 8–10 | `CREATE DATABASE IF NOT EXISTS \`inventory_management\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;` | Cria o banco com o nome exato `inventory_management` apenas se ainda não existir (`IF NOT EXISTS`), fixando explicitamente `utf8mb4` e `utf8mb4_0900_ai_ci`. |
| 12 | `USE \`inventory_management\`;` | Seleciona o banco recém-criado como contexto ativo da sessão. |
| 14–22 | `SELECT SCHEMA_NAME ... FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = 'inventory_management';` | Consulta o catálogo interno do MySQL (`information_schema.SCHEMATA`) e variáveis do servidor para validar imediatamente o nome do banco, charset, collation, timezone global/sessão e engine padrão. |

---

## 3. Arquivo `docker-compose.yml`

Orquestra um container **MySQL 8.4 LTS** isolado para desenvolvimento local, aplicando automaticamente `database/my.cnf` e `database/01_create_database.sql`.

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1 | `services:` | Bloco raiz que define os serviços gerenciados pelo Docker Compose. |
| 2 | `mysql:` | Nome do serviço de banco de dados. |
| 3 | `image: mysql:8.4` | Utiliza explicitamente a imagem oficial **MySQL 8.4 LTS**, conforme especificado para o projeto. |
| 4 | `container_name: keener_mysql` | Define um nome previsível para o container, facilitando inspeção de logs e acesso via CLI. |
| 5 | `restart: unless-stopped` | Reinicia o container automaticamente em caso de falha ou reinicialização do Docker, a menos que seja parado manualmente. |
| 6–11 | `command:` | Passa explicitamente `--default-storage-engine=InnoDB`, `--character-set-server=utf8mb4`, `--collation-server=utf8mb4_0900_ai_ci`, `--default-time-zone=+00:00` e `--sql-mode=...` na inicialização do `mysqld`. Isso é essencial no Windows/Docker porque arquivos montados via *bind mount* (`keener.cnf`) podem aparecer como *world-writable* (`0777`) dentro do Linux e serem ignorados por segurança pelo MySQL. |
| 12 | `environment:` | Variáveis de ambiente passadas para a inicialização do MySQL. |
| 7 | `MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD:-keener_root_dev}` | Senha do usuário `root` (permite sobrescrita via variável de ambiente, com valor padrão apenas para desenvolvimento local). |
| 8 | `MYSQL_DATABASE: inventory_management` | Instrui a imagem oficial a garantir a existência do banco `inventory_management` na inicialização inicial. |
| 9–10 | `MYSQL_USER` e `MYSQL_PASSWORD` | Cria um usuário dedicado para a aplicação (`keener_app` por padrão), evitando o uso direto de `root` pela API em etapas futuras. *(Nota: na Etapa 2/4, ao usar Prisma Migrate com shadow database, avaliaremos se o usuário da aplicação receberá permissão para criar o shadow database ou se usaremos uma conta específica para migrações.)* |
| 11 | `TZ: UTC` | Define o fuso horário do sistema operacional do container como UTC. |
| 12–13 | `ports: - "${MYSQL_PORT:-3306}:3306"` | Expõe a porta padrão `3306` do MySQL para o host (permitindo troca via `MYSQL_PORT` se a porta já estiver ocupada). |
| 14 | `volumes:` | Mapeamento de armazenamento persistente e arquivos de configuração. |
| 15 | `keener_mysql_data:/var/lib/mysql` | Volume nomeado que preserva os dados do banco mesmo se o container for recriado. |
| 16 | `./database/my.cnf:/etc/mysql/conf.d/keener.cnf:ro` | Monta o arquivo `my.cnf` em modo somente leitura (`:ro`) na pasta de configurações customizadas do MySQL. |
| 17 | `./database/01_create_database.sql:/docker-entrypoint-initdb.d/01_create_database.sql:ro` | Monta o script SQL em modo somente leitura para execução automática na primeira inicialização do volume. |
| 18–23 | `healthcheck:` | Executa `mysqladmin ping` a cada 10 segundos (com período inicial de 30s) para confirmar que o MySQL está pronto para aceitar conexões. |
| 25–27 | `volumes: keener_mysql_data:` | Declara o volume persistente utilizado pelo serviço `mysql`. |

---

## 4. Padrões já alinhados para as próximas etapas (ainda não implementados)

Conforme a ordem definida para o projeto, os itens abaixo **não** foram criados nesta etapa e serão aplicados apenas a partir das **Etapas 2, 3 e 4** (Prisma + Migrations):

- **Identificadores (`INT UNSIGNED`)**: Chaves primárias (`id`) e chaves estrangeiras (`productId`, `userId`) usarão `@db.UnsignedInt` no Prisma para mapear para `INT UNSIGNED` no MySQL.
- **Datas e horas (`DATETIME(3)`)**: Campos como `createdAt` e `updatedAt` usarão `@db.DateTime(3)` em UTC.
- **Valores monetários (`DECIMAL(12,2)`)**: O campo `price` dos produtos usará `@db.Decimal(12, 2)`.
- **Idioma do produto**: Textos voltados ao usuário final, dados iniciais (seed), mensagens de validação e documentação do sistema serão escritos em **português**.

---

<a id="etapa-2"></a>

# Etapa 2 — Configuração do Prisma (`CONFIGURE PRISMA`)

Este documento explica linha por linha os arquivos criados na **Etapa 2 (2 - CONFIGURE PRISMA)** do sistema de controle de estoque da **Keener**.

> **Escopo desta etapa:** Inicializar o pacote Node.js do backend apenas com as dependências do Prisma, configurar a string de conexão (`DATABASE_URL`) com o banco `inventory_management` em MySQL 8.4 LTS e preparar o arquivo `schema.prisma` sem models (que serão criados na Etapa 3).

---

## 1. Arquivo `.gitignore` (raiz do projeto)

Evita que arquivos sensíveis ou gerados automaticamente sejam versionados no Git.

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1 | `node_modules/` | Ignora as dependências instaladas pelo `npm`, que são pesadas e reproduzíveis via `package-lock.json`. |
| 2 | `.env` | Impede o envio de variáveis de ambiente locais e credenciais na raiz. |
| 3 | `backend/.env` | Garante especificamente que o arquivo `.env` dentro de `backend/` nunca seja commitado. |
| 4 | `dist/` | Ignora diretórios de build caso haja compilação futura. |
| 5 | `*.log` | Ignora arquivos de log gerados por ferramentas e servidores. |

---

## 2. Arquivo `backend/package.json`

Manifesto Node.js do backend, contendo nesta etapa apenas o Prisma CLI e o Prisma Client.

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 2 | `"name": "keener-inventory-backend"` | Identifica o pacote do backend dentro do projeto Keener. |
| 3 | `"version": "1.0.0"` | Versão inicial do pacote. |
| 4 | `"description": "Backend do sistema de controle de estoque da Keener"` | Descrição do pacote em português, seguindo o padrão do projeto. |
| 5 | `"private": true` | Impede publicação acidental do pacote no registro público do `npm`. |
| 6–10 | `"scripts": { ... }` | Atalhos úteis do Prisma nesta etapa: `prisma:validate` (valida o schema), `prisma:format` (formata o schema) e `prisma:studio` (abre interface visual do banco). |
| 11–13 | `"dependencies": { "@prisma/client": "^6.19.3" }` | Cliente gerado pelo Prisma para consultar o MySQL com tipagem e segurança contra SQL injection. Fixado na linha estável **6.19.x**, que oferece suporte nativo direto ao MySQL sem exigir adaptadores externos. |
| 14–16 | `"devDependencies": { "prisma": "^6.19.3" }` | CLI do Prisma usado em desenvolvimento para validar schemas, gerar o client e executar migrações (`prisma migrate`). |

---

## 3. Arquivos `backend/.env` e `backend/.env.example`

Armazenam a string de conexão do Prisma com o banco `inventory_management` criado na Etapa 1.

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| `backend/.env` (1) | `DATABASE_URL="mysql://root:keener_root_dev@127.0.0.1:3306/inventory_management"` | Conecta via protocolo `mysql://` ao container Docker na porta `3306` (`127.0.0.1` evita ambiguidade de resolução IPv6 `::1` no Windows). Usa `root` em desenvolvimento local porque o `prisma migrate dev` (Etapa 4) precisa criar e remover um *shadow database* temporário para validar as migrações. |
| `backend/.env.example` (1–3) | Comentários + `DATABASE_URL` modelo | Serve como modelo versionável para outros desenvolvedores saberem exatamente qual variável configurar sem expor senhas reais. |

---

## 4. Arquivo `backend/prisma/schema.prisma`

Arquivo principal de configuração do Prisma ORM.

| Linha | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1 | `// Etapa 2: Configuração do Prisma ORM (os models serão criados na Etapa 3)` | Documenta que o arquivo está intencionalmente sem models nesta etapa. |
| 3–5 | `generator client { provider = "prisma-client-js" }` | Configura o gerador padrão do Prisma Client em JavaScript/TypeScript para uso futuro no backend Node.js + Express. |
| 7–10 | `datasource db { provider = "mysql"; url = env("DATABASE_URL") }` | Define o MySQL como banco de dados alvo e lê a URL de conexão da variável `DATABASE_URL` definida em `backend/.env`. |

---

<a id="etapa-3"></a>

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

---

<a id="etapa-4"></a>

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

---

<a id="etapa-5"></a>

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

---

<a id="etapa-6"></a>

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

---

<a id="etapa-7"></a>

# Etapa 7 — Estruturação do Backend e Inicialização do Express (`STRUCTURE BACKEND INITIALIZE EXPRESS`)

Este documento explica linha por linha os arquivos criados na **Etapa 7 (7 - STRUCTURE BACKEND INITIALIZE EXPRESS)** do sistema de controle de estoque da **Keener**.

> **Escopo desta etapa:** Instalar as dependências HTTP/segurança/validação (`express`, `cors`, `helmet`, `dotenv`, `jsonwebtoken`, `zod`), estruturar as pastas em `backend/src/` e inicializar o servidor Express com tratamento centralizado de erros e rota `/api/health`. A conexão das rotas de negócio (`/auth`, `/products`, `/stocks`) ao MySQL via Prisma será feita na **Etapa 8 (`CONNECT BACKEND TO DB`)**.

---

## 1. Estrutura de Pastas (`backend/src/`)

- `src/config/` — Carregamento e validação de variáveis de ambiente.
- `src/utils/` — Utilitários e classes de erro operacional.
- `src/middlewares/` — Interceptadores globais (`notFound`, `errorHandler`).
- `src/routes/` — Roteamento modular da API REST (`/api`).
- `src/app.js` — Configuração da instância do Express (middlewares + rotas).
- `src/server.js` — Inicialização do servidor HTTP e encerramento gracioso (*graceful shutdown*).

---

## 2. Variáveis de Ambiente (`backend/.env` e `backend/.env.example`)

| Variável | Função e Motivo |
| :--- | :--- |
| `DATABASE_URL` | String de conexão MySQL já configurada na Etapa 2. |
| `PORT=3001` | Porta HTTP da API Express (separada da porta `5173` padrão do Vite/React). |
| `NODE_ENV=development` | Controla logs detalhados de erro apenas em desenvolvimento. |
| `JWT_SECRET` | Chave secreta usada para assinar e verificar tokens JWT na autenticação. |
| `JWT_EXPIRES_IN="8h"` | Tempo de expiração do token JWT para manter o usuário conectado durante o uso. |
| `CORS_ORIGIN="http://localhost:5173"` | Origem autorizada do frontend React para requisições CORS com credenciais. |

---

## 3. `backend/src/config/env.js`

| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1–3 | `dotenv.config()` | Carrega as variáveis de `backend/.env` para `process.env`. |
| 5–11 | `requiredVars = ['DATABASE_URL', 'JWT_SECRET']` | Falha imediatamente na inicialização (*fail-fast*) se alguma variável crítica estiver ausente. |
| 13–20 | `const env = { ... }` | Centraliza e tipa as configurações (`port` como `Number`, valores padrão seguros para ambiente local). |

---

## 4. `backend/src/utils/AppError.js`

| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 1–8 | `class AppError extends Error` | Classe de erro operacional para retornar códigos HTTP semânticos (`400`, `401`, `404`, `409`, `422`) com mensagem clara em português e campo opcional `details`. |

---

## 5. Middlewares Globais (`notFound.js` e `errorHandler.js`)

### `backend/src/middlewares/notFound.js`
| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 3–5 | `next(new AppError(..., 404))` | Intercepta qualquer rota não mapeada e encaminha um erro `404` padronizado para o `errorHandler`. |

### `backend/src/middlewares/errorHandler.js`
| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 6–11 | `if (err instanceof AppError)` | Retorna o `statusCode` e a mensagem operacional em JSON (`{ erro, detalhes? }`). |
| 13–21 | `if (err instanceof ZodError)` | Converte erros de validação de entrada do Zod em resposta `400` estruturada com campo e mensagem. |
| 23–27 | `if (err instanceof SyntaxError ...)` | Trata JSON malformado no corpo da requisição com status `400` amigável em português. |
| 29–35 | `console.error` + `500` | Registra erros inesperados apenas fora de produção e retorna `500` genérico sem vazar detalhes internos. |

---

## 6. Rotas (`health.routes.js` e `index.js`)

### `backend/src/routes/health.routes.js`
| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 5–11 | `healthRouter.get('/', ...)` | Endpoint `GET /api/health` que responde `200 OK` com status do serviço e timestamp UTC (`toISOString()`). |

### `backend/src/routes/index.js`
| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 6 | `apiRouter.use('/health', healthRouter);` | Monta a rota de saúde sob `/api/health`, deixando o roteador preparado para receber `/auth`, `/products` e `/stocks` na Etapa 8. |

---

## 7. `backend/src/app.js` e `backend/src/server.js`

### `backend/src/app.js`
| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 10 | `app.use(helmet());` | Adiciona cabeçalhos HTTP de segurança contra vulnerabilidades comuns. |
| 11–16 | `app.use(cors({ origin: env.corsOrigin, credentials: true }));` | Habilita comunicação apenas a partir da origem configurada do frontend React. |
| 17 | `app.use(express.json({ limit: '1mb' }));` | Faz parsing seguro de payloads JSON limitando o tamanho a `1mb`. |
| 19 | `app.use('/api', apiRouter);` | Prefixa todas as rotas da API com `/api`. |
| 21–22 | `app.use(notFound); app.use(errorHandler);` | Registra o tratamento de 404 e de erros após todas as rotas. |

### `backend/src/server.js`
| Linha(s) | Conteúdo | Explicação e Motivo |
| :--- | :--- | :--- |
| 4–6 | `app.listen(env.port, ...)` | Inicia o servidor HTTP na porta configurada (`3001`). |
| 8–16 | `shutdown('SIGINT' / 'SIGTERM')` | Fecha o servidor HTTP de forma limpa quando o processo recebe sinal de encerramento. |

---

<a id="etapa-8"></a>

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

---

<a id="etapa-9"></a>

# Etapa 9 — Frontend React + React Router DOM

Este documento explica os arquivos criados na camada `frontend/` para o sistema de controle de estoque da **Keener**, inteiramente em português (`pt-BR`) e conectado à API REST Express/Prisma/MySQL.

---

## 1. Configuração e Infraestrutura (`frontend/`)

- **`frontend/package.json`**: Configura `react`, `react-dom`, `react-router-dom` e `vite` (`@vitejs/plugin-react`), com scripts `dev`, `build` e `preview`.
- **`frontend/vite.config.js`**: Configura o servidor de desenvolvimento na porta `5173` e proxy de `/api` para `http://127.0.0.1:3001`, evitando problemas de CORS em desenvolvimento.
- **`frontend/index.html`**: Define `lang="pt-BR"` e o título `Keener — Controle de Estoque`.

---

## 2. Comunicação com a API e Utilitários

- **`frontend/src/services/api.js`**:
  - Centraliza todas as chamadas `fetch` para `/api`.
  - Lê e grava o token JWT em `localStorage` (`keener_token`), anexando `Authorization: Bearer <token>` automaticamente.
  - Em respostas `401`, aciona `unauthorizedHandler` para encerrar a sessão expirada e redirecionar para `/login`.
- **`frontend/src/utils/formatters.js`**:
  - `formatCurrency`: formata valores em Real (`R$`) usando `Intl.NumberFormat('pt-BR')`.
  - `formatDateTime`: formata timestamps UTC em dia, mês, ano e hora no padrão `pt-BR`.

---

## 3. Autenticação e Proteção de Rotas (`React Router DOM`)

- **`frontend/src/contexts/AuthContext.jsx`**:
  - Mantém o estado global de autenticação (`user`, `loading`, `isAuthenticated`).
  - Ao carregar a aplicação, consulta `GET /api/auth/me` para manter o usuário conectado durante navegações e recarregamentos.
  - Expõe `login`, `register` e `logout`.
- **`frontend/src/components/ProtectedRoute.jsx`**:
  - `PrivateRoute`: bloqueia páginas restritas (`/produtos`, `/estoque`, `/estoque/produto/:productId`) para usuários não autenticados, redirecionando para `/login`.
  - `PublicOnlyRoute`: redireciona usuários já autenticados para `/produtos`.
- **`frontend/src/components/Layout.jsx`**:
  - Barra superior fixa com navegação (`Produtos`, `Estoque`), identificação do usuário logado e botão `Sair`.
- **`frontend/src/pages/LoginPage.jsx`** e **`RegisterPage.jsx`**:
  - Telas públicas de login (`/login`) e cadastro (`/cadastro`) com validação e exibição de erros retornados pela API.

---

## 4. Produtos e Estoque

- **`frontend/src/pages/ProductsPage.jsx`** (`/produtos`):
  - Listagem paginada de produtos com busca por **nome ou SKU**.
  - Modal de cadastro e edição com **todos os campos editáveis** (`name`, `sku`, `description`, `price`, `quantity`).
  - Exclusão com confirmação e exibição amigável caso haja histórico de estoque (`409`).
  - Link direto `Histórico` para consultar o log do produto.
- **`frontend/src/pages/StocksPage.jsx`** (`/estoque`):
  - Formulário de movimentação (`ENTRADA` e `SAIDA`) com validação de saldo disponível antes do envio e atualização automática do saldo.
  - Histórico geral com filtros por produto e tipo, paginação, data/hora e usuário responsável.
- **`frontend/src/pages/ProductStockLogPage.jsx`** (`/estoque/produto/:productId`):
  - Consulta dedicada e paginada do log de movimentações de um produto específico.

---

<a id="etapa-10"></a>

# Etapa 10 — Hardening de Segurança (Rate Limiter, Anti-Spam e Anti-Script/XSS)

Este documento explica as proteções de segurança adicionadas ao backend da **Keener** para mitigar spam, força bruta, injeção de scripts (XSS) e abuso de requisições.

---

## 1. Rate Limiter e Anti-Spam (`backend/src/middlewares/rateLimiter.js`)

Utiliza `express-rate-limit` com cabeçalhos padrão `draft-8` e respostas `429 Too Many Requests` em português:

- **`apiLimiter`** (`/api`): Máximo de `300` requisições a cada `15` minutos por IP.
- **`loginLimiter`** (`POST /api/auth/login`): Máximo de `15` tentativas **falhas** a cada `15` minutos por IP (`skipSuccessfulRequests: true`, protegendo contra força bruta sem penalizar logins legítimos).
- **`registerLimiter`** (`POST /api/auth/register`): Máximo de `10` cadastros por hora por IP, bloqueando criação em massa de contas (spam).

---

## 2. Bloqueio de Scripts, HTML e Honeypot (`sanitize.js`, `auth.validator.js`, `product.validator.js`)

- **`backend/src/validators/sanitize.js`**: Rejeita tags HTML (`<script>`, `<img>`, etc.), URLs `javascript:`, handlers inline (`onerror=`, `onload=`) e bytes nulos (`\0`) nos campos de texto (`name`, `sku`, `description`) com erro `400`.
- **Honeypot anti-spam (`registerSchema`)**: O campo opcional `website` exige tamanho `0`; bots automatizados que preenchem todos os campos de formulário são rejeitados antes de tocar o banco.

---

## 3. Cabeçalhos de Segurança HTTP (`backend/src/app.js`)

- `app.disable('x-powered-by')` oculta a tecnologia do servidor.
- `helmet` configurado com **Content Security Policy (CSP)** restrita (`default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`).
