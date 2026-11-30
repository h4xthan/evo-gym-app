import { useUi } from '../context/UiContext.jsx';

export function SystemBanner() {
  const { online, servicioCaido, mongoCaido, degradado, baseCaida } = useUi();
  const caidaTiDB = servicioCaido || baseCaida === 'tidb';
  const caidaMongo = mongoCaido || degradado || baseCaida === 'mongodb';
  let texto = null;
  let icono = null;
  if (!online) {
    texto = 'Modo sin conexión · Guardado local. Sincronizaremos al volver.';
    icono = '◍';
  } else if (caidaTiDB && caidaMongo) {
    texto = 'No pudimos conectar con TiDB ni con MongoDB. Reintentando…';
    icono = '!';
  } else if (caidaTiDB) {
    texto = 'No pudimos conectar con TiDB. Reintentando…';
    icono = '!';
  } else if (caidaMongo) {
    texto = 'No pudimos conectar con MongoDB. El historial no está disponible temporalmente.';
    icono = '◐';
  }
  if (!texto) return null;
  return (
    <div className={`system-banner ${!online ? 'system-banner--offline' : ''}`} role="status">
      <span className="system-banner__icon">{icono}</span>
      <span>{texto}</span>
    </div>
  );
}

export function Toast() {
  const { toast } = useUi();
  if (!toast) return null;
  return (
    <div className={`toast toast--${toast.tipo}`} role="status">
      {toast.mensaje}
    </div>
  );
}
