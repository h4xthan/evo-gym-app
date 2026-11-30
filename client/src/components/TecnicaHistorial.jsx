import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Origen from './Origen.jsx';
import { Card } from './ui.jsx';
import { api } from '../lib/api.js';
import { listarAnalisisCache, listarAnalisisPendientes } from '../lib/offline.js';

function fechaTexto(valor) {
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
}

export default function TecnicaHistorial({ titulo = 'MIS ANÁLISIS', limit = 3, compact = false }) {
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vivo = true;
    async function cargar() {
      let servidor = [];
      try {
        const res = await api.get('/api/tecnica');
        servidor = res.analisis || [];
      } catch {
        servidor = [];
      }
      const [cache, pendientes] = await Promise.all([
        listarAnalisisCache().catch(() => []),
        listarAnalisisPendientes().catch(() => []),
      ]);
      const mapa = new Map();
      for (const a of [...servidor, ...cache]) mapa.set(a.analisis_id, { ...a, estado: 'guardado' });
      for (const a of pendientes) {
        if (!mapa.has(a.analisis_id)) mapa.set(a.analisis_id, { ...a, estado: 'pendiente' });
      }
      const lista = [...mapa.values()].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
      if (vivo) {
        setItems(lista);
        setCargando(false);
      }
    }
    cargar();
    return () => {
      vivo = false;
    };
  }, []);

  const visibles = items.slice(0, limit);

  return (
    <Card>
      <div className="row mb-12">
        <h3 className="h3 grow">{titulo}</h3>
        {compact && (
          <Link className="btn btn--text btn--sm" to="/tecnica">
            VER TODOS
          </Link>
        )}
      </div>
      {cargando ? (
        <p className="muted">Cargando análisis…</p>
      ) : visibles.length ? (
        <ul className="tecnica-historial">
          {visibles.map((a) => (
            <li key={a.analisis_id} className="tecnica-historial__item">
              <div>
                <strong>{a.ejercicio_nombre || 'Análisis de técnica'}</strong>
                <span className="muted">
                  {fechaTexto(a.fecha)} · {a.repeticiones || 0}/{a.repeticiones_detectadas || 0} válidas · {a.precision_pct || 0}% precisión · {a.confiabilidad || 'media'}
                </span>
              </div>
              <span className={`tecnica-estado ${a.estado === 'pendiente' ? 'tecnica-estado--pendiente' : ''}`}>
                {a.estado === 'pendiente' ? 'PENDIENTE' : 'GUARDADO'}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Aún no hay análisis guardados. Prueba la técnica de algún ejercicio.</p>
      )}
      <Origen mongo={['analisis_tecnica']} />
    </Card>
  );
}
