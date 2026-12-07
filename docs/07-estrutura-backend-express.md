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
