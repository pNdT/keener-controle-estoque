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
