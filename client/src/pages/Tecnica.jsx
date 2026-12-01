import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout, PageHeader } from '../components/Layout.jsx';
import Origen from '../components/Origen.jsx';
import TecnicaHistorial from '../components/TecnicaHistorial.jsx';
import { Card, Input } from '../components/ui.jsx';
import { IconSearch } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { obtenerFicha } from '../lib/tecnica.js';
import { useUi } from '../context/UiContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const ORDEN = ['Pecho', 'Espalda', 'Pierna', 'Hombro', 'Brazo', 'Core'];

export default function Tecnica() {
  const { mostrarAviso } = useUi();
  const { usuario } = useAuth();
  const premium = Boolean(usuario?.premium);
  const [ejercicios, setEjercicios] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vivo = true;
    api
      .get('/api/ejercicios?catalogo=1')
      .then((res) => {
        if (!vivo) return;
        setEjercicios((res.ejercicios || []).filter((e) => e.categoria !== 'personalizado'));
      })
      .catch((err) => {
        if (vivo) mostrarAviso(err.message, 'error');
      })
      .finally(() => {
        if (vivo) setCargando(false);
      });
    return () => {
      vivo = false;
    };
  }, [mostrarAviso]);

  const grupos = useMemo(() => {
    const filtrados = ejercicios.filter((e) =>
      `${e.nombre} ${e.grupo_muscular}`.toLowerCase().includes(busqueda.trim().toLowerCase()),
    );
    return ORDEN.map((grupo) => ({
      grupo,
      items: filtrados.filter((e) => e.grupo_muscular === grupo),
    })).filter((g) => g.items.length);
  }, [ejercicios, busqueda]);

  return (
    <AppLayout>
      <PageHeader
        showLogo
        eyebrow="TÉCNICA EVO"
        title="APRENDE Y MEJORA"
        subtitle={
          premium
            ? 'Mira cómo se hace y analiza tu ejecución cuando quieras.'
            : 'Cuéntanos cómo te sientes y recibe una guía breve para cada ejercicio.'
        }
      />
      <div className="search mb-16">
        <IconSearch />
        <Input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar ejercicio"
          aria-label="Buscar ejercicio"
        />
      </div>
      {cargando ? (
        <Card>
          <p className="muted">Cargando catálogo…</p>
        </Card>
      ) : grupos.length ? (
        grupos.map(({ grupo, items }) => (
          <section key={grupo} className="mb-16">
            <span className="eyebrow">{grupo.toUpperCase()}</span>
            <ul className="tecnica-lista mt-8">
              {items.map((ejercicio) => {
                const ficha = obtenerFicha(ejercicio);
                return (
                  <li key={ejercicio.id}>
                    <Card className="tecnica-card">
                      <div className="row">
                        <div className="grow">
                          <strong>{ejercicio.nombre}</strong>
                          <span className="muted">{ejercicio.grupo_muscular} · {ejercicio.equipo}</span>
                        </div>
                        <Link className="btn btn--primary btn--sm" to={`/tecnica/${ejercicio.id}`}>
                          {premium ? 'VER' : 'AYUDA'}
                        </Link>
                      </div>
                      <span className="tecnica-nivel">
                        {ficha.nivel === 'detallado' ? 'ANÁLISIS DETALLADO' : 'ANÁLISIS GENERAL'}
                      </span>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : (
        <Card>
          <p className="muted">No encontramos ejercicios con ese nombre.</p>
        </Card>
      )}
      <TecnicaHistorial titulo="HISTORIAL DE TÉCNICA" limit={8} />
      <Origen tidb={['ejercicios']} mongo={['analisis_tecnica']} />
    </AppLayout>
  );
}
