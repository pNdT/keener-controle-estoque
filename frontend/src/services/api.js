const TOKEN_KEY = 'keener_token';
const API_BASE = import.meta.env.VITE_API_URL || '/api';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, { method = 'GET', body, params } = {}) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url.toString(), {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && unauthorizedHandler && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      unauthorizedHandler();
    }

    const detailMsg = Array.isArray(data.detalhes) && data.detalhes.length > 0
      ? ` ${data.detalhes.map((d) => d.mensagem).join(' ')}`
      : '';

    const error = new Error((data.erro || data.message || 'Erro na comunicação com o servidor.') + detailMsg);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
