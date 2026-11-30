import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export default function PwaUpdate() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateSW, setUpdateSW] = useState(null);
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    const update = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
      },
      onOfflineReady() {
        setOfflineReady(true);
        setTimeout(() => setOfflineReady(false), 4000);
      },
    });
    setUpdateSW(() => update);
  }, []);

  if (!needRefresh && !offlineReady) return null;

  return (
    <div className="pwa-toast" role="status">
      <span>
        {needRefresh
          ? 'Hay una nueva versión de EVO disponible.'
          : 'EVO está lista para usarse sin conexión.'}
      </span>
      {needRefresh && (
        <button type="button" className="btn btn--primary btn--sm" onClick={() => updateSW?.(true)}>
          ACTUALIZAR
        </button>
      )}
    </div>
  );
}
