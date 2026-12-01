import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const UiContext = createContext(null);

export function UiProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [health, setHealth] = useState({ tidb: null, mongodb: null });
  const [degradado, setDegradado] = useState(false);
  const [baseCaida, setBaseCaida] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [origen, setOrigenState] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('origen') === '1' || localStorage.getItem('evo-origen') === '1';
  });
  const timer = useRef(null);

  const mostrarAviso = useCallback((mensaje, tipo = 'info') => {
    setToast({ mensaje, tipo, id: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const consultarSalud = useCallback(async () => {
    try {
      const res = await fetch(`/health?ts=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const tidb = typeof data.tidb === 'boolean' ? data.tidb : null;
      const mongodb = typeof data.mongodb === 'boolean' ? data.mongodb : null;
      setHealth({ tidb, mongodb });
      setBaseCaida(null);
      setDegradado(mongodb === false);
      if (tidb === false) setBaseCaida('tidb');
      else if (mongodb === false) setBaseCaida('mongodb');
    } catch {
      return;
    }
  }, []);

  const setOrigen = useCallback((valor) => {
    setOrigenState(valor);
    localStorage.setItem('evo-origen', valor ? '1' : '0');
  }, []);

  useEffect(() => {
    consultarSalud();
    const interval = setInterval(consultarSalud, 30_000);
    const onDegraded = () => {
      setDegradado(true);
      consultarSalud();
    };
    const onDbCaida = (e) => {
      const base = e.detail?.base;
      if (base !== 'tidb' && base !== 'mongodb') return;
      setBaseCaida(base);
      setDegradado(base === 'mongodb');
      mostrarAviso(`No pudimos conectar con ${base === 'tidb' ? 'TiDB' : 'MongoDB'}.`, 'error');
      setTimeout(consultarSalud, 150);
    };
    const onServiceDown = () => consultarSalud();
    const onOnline = () => {
      setOnline(true);
      consultarSalud();
    };
    const onOffline = () => {
      setOnline(false);
      mostrarAviso('Estás sin conexión. Guardaremos tu sesión en el dispositivo.', 'info');
    };
    const onSync = (e) => {
      mostrarAviso(`Sincronizamos ${e.detail.cantidad} sesión(es) pendiente(s).`, 'success');
    };
    const onAnalisisSync = (e) => {
      mostrarAviso(`Sincronizamos ${e.detail.cantidad} análisis de técnica.`, 'success');
    };
    window.addEventListener('evo:degradado', onDegraded);
    window.addEventListener('evo:db-caida', onDbCaida);
    window.addEventListener('evo:service-down', onServiceDown);
    window.addEventListener('evo:sin-conexion', onOffline);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('evo:sync', onSync);
    window.addEventListener('evo:analisis-sync', onAnalisisSync);
    return () => {
      clearInterval(interval);
      window.removeEventListener('evo:degradado', onDegraded);
      window.removeEventListener('evo:db-caida', onDbCaida);
      window.removeEventListener('evo:service-down', onServiceDown);
      window.removeEventListener('evo:sin-conexion', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('evo:sync', onSync);
      window.removeEventListener('evo:analisis-sync', onAnalisisSync);
    };
  }, [consultarSalud, mostrarAviso]);

  const servicioCaido = health.tidb === false;
  const mongoCaido = health.mongodb === false;

  const value = useMemo(
    () => ({
      toast,
      mostrarAviso,
      health,
      consultarSalud,
      degradado,
      setDegradado,
      baseCaida,
      servicioCaido,
      mongoCaido,
      online,
      origen,
      setOrigen,
    }),
    [toast, mostrarAviso, health, consultarSalud, degradado, baseCaida, servicioCaido, mongoCaido, online, origen, setOrigen],
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error('useUi fuera de UiProvider');
  return ctx;
}
