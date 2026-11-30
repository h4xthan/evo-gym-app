import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../lib/api.js';

const AuthContext = createContext(null);
const USER_KEY = 'evo-usuario';

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => getToken());
  const [usuario, setUsuario] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  });

  const guardar = (nuevoToken, nuevoUsuario) => {
    setToken(nuevoToken);
    setTokenState(nuevoToken);
    setUsuario(nuevoUsuario);
    localStorage.setItem(USER_KEY, JSON.stringify(nuevoUsuario));
  };

  const cerrarSesion = () => {
    setToken(null);
    setTokenState(null);
    setUsuario(null);
    localStorage.removeItem(USER_KEY);
  };

  const login = async (email, password) => {
    const data = await api.post('/api/auth/login', { email, password });
    guardar(data.token, data.usuario);
    return data.usuario;
  };

  const registro = async (datos) => {
    const data = await api.post('/api/auth/registro', datos);
    guardar(data.token, data.usuario);
    return data.usuario;
  };

  const cambiarDemo = async (perfil) => {
    const data = await api.post('/api/demo/perfil', { perfil });
    guardar(data.token, data.usuario);
    return data;
  };

  const refrescar = async () => {
    try {
      const data = await api.get('/api/perfil');
      if (data?.usuario) {
        setUsuario(data.usuario);
        localStorage.setItem(USER_KEY, JSON.stringify(data.usuario));
      }
      return data;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const onLogout = () => cerrarSesion();
    window.addEventListener('evo:logout', onLogout);
    return () => window.removeEventListener('evo:logout', onLogout);
  }, []);

  useEffect(() => {
    if (token) refrescar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const value = useMemo(
    () => ({
      token,
      usuario,
      autenticado: Boolean(token),
      login,
      registro,
      cerrarSesion,
      cambiarDemo,
      refrescar,
      setUsuario,
    }),
    [token, usuario],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fuera de AuthProvider');
  return ctx;
}
