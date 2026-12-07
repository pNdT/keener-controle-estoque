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
