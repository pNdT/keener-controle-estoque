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
