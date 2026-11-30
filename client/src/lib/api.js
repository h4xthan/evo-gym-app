const TOKEN_KEY = 'evo-token';

export class ApiError extends Error {
  constructor(status, message, code, data) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function notificarBase(data) {
  const codigo = String(data?.code || '');
  const base =
    data?.base || (codigo.includes('MONGO') ? 'mongodb' : codigo.includes('TIDB') ? 'tidb' : null);
  if (base) {
    window.dispatchEvent(new CustomEvent('evo:db-caida', { detail: { base } }));
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    window.dispatchEvent(new CustomEvent('evo:sin-conexion'));
    throw new ApiError(0, 'Sin conexión. Tus datos locales siguen a salvo.', 'OFFLINE');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  notificarBase(data);
  if (data?.degradado) {
    window.dispatchEvent(new CustomEvent('evo:degradado'));
  }

  if (res.status === 401) {
    window.dispatchEvent(new CustomEvent('evo:logout'));
  }

  if (!res.ok) {
    if (res.status === 503) {
      window.dispatchEvent(new CustomEvent('evo:service-down'));
    }
    throw new ApiError(
      res.status,
      data?.error || 'Algo salió mal. Intenta de nuevo.',
      data?.code || 'ERROR',
      data,
    );
  }
  return data;
}

async function descargarJson(path, nombreArchivo) {
  const token = getToken();
  let res;
  try {
    res = await fetch(path, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    window.dispatchEvent(new CustomEvent('evo:sin-conexion'));
    throw new ApiError(0, 'Sin conexión. Tus datos locales siguen a salvo.', 'OFFLINE');
  }

  const texto = await res.text();
  let data = null;
  try {
    data = JSON.parse(texto);
  } catch {
    data = null;
  }

  notificarBase(data);
  if (data?.degradado) {
    window.dispatchEvent(new CustomEvent('evo:degradado'));
  }
  if (res.status === 401) {
    window.dispatchEvent(new CustomEvent('evo:logout'));
  }
  if (!res.ok) {
    if (res.status === 503) window.dispatchEvent(new CustomEvent('evo:service-down'));
    throw new ApiError(
      res.status,
      data?.error || 'No se pudo descargar el respaldo.',
      data?.code || 'ERROR',
      data,
    );
  }

  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  descargar: descargarJson,
};
