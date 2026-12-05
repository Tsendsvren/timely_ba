// Backend REST API-тай харилцах нимгэн давхарга. JWT-г sessionStorage-д хадгална (reload-д алдагдахгүй).
const TOKEN_KEY = 'timely.token';
let memoryToken = null;

export function getToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) || memoryToken;
  } catch {
    return memoryToken;
  }
}

export function setToken(token) {
  memoryToken = token;
  try {
    if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
    else window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage хаалттай бол санах ойд л хадгална */
  }
}

export class RequestError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined || isForm ? body : JSON.stringify(body) });
  } catch {
    throw new RequestError(0, 'Сервертэй холбогдож чадсангүй');
  }
  if (res.status === 204) return {};
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new RequestError(res.status, data.message || `Алдаа гарлаа (${res.status})`, data.field);
  return data;
}
