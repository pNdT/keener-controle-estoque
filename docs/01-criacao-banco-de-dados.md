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
