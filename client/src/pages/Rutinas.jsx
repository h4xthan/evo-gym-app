import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/Layout.jsx';
import Logo from '../components/Logo.jsx';
import Origen from '../components/Origen.jsx';
import Sheet from '../components/Sheet.jsx';
import { Button, Card, Eyebrow, Field, Input, Select } from '../components/ui.jsx';
import { IconChevron, IconPlus, IconSearch } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { guardarRutinasCache, obtenerRutinasCache } from '../lib/offline.js';
import { useUi } from '../context/UiContext.jsx';

const GRUPOS = ['Todo', 'Pecho', 'Espalda', 'Pierna', 'Hombro', 'Brazo', 'Core'];
const EQUIPOS = ['Todo', 'Mancuernas', 'Barra', 'Polea', 'Máquina', 'Peso corporal'];

export default function Rutinas() {
  const navigate = useNavigate();
  const { mostrarAviso } = useUi();
  const [rutinas, setRutinas] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('evo-rutinas') || '[]');
    } catch {
      return [];
    }
  });
  const [ejercicios, setEjercicios] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('evo-ejercicios') || '[]');
    } catch {
      return [];
    }
  });
  const [cargando, setCargando] = useState(rutinas.length === 0);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [grupo, setGrupo] = useState('Todo');
  const [equipo, setEquipo] = useState('Todo');
  const [sheetFiltro, setSheetFiltro] = useState(null);
  const [sheetCrear, setSheetCrear] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const [nuevo, setNuevo] = useState({ nombre: '', grupo_muscular: 'Pecho', equipo: 'Mancuernas' });
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true);
    setError('');
    const [resRutinas, resEjercicios] = await Promise.allSettled([
      api.get('/api/rutinas'),
      api.get('/api/ejercicios'),
    ]);
    const errores = [];

    if (resRutinas.status === 'fulfilled') {
      const lista = resRutinas.value.rutinas || [];
      setRutinas(lista);
      localStorage.setItem('evo-rutinas', JSON.stringify(lista));
      guardarRutinasCache(lista).catch(() => {});
    } else {
      errores.push(resRutinas.reason?.message || 'No pudimos cargar tus rutinas.');
      const cache = await obtenerRutinasCache().catch(() => []);
      if (cache?.length) setRutinas(cache);
    }

    if (resEjercicios.status === 'fulfilled') {
      const lista = resEjercicios.value.ejercicios || [];
      setEjercicios(lista);
      localStorage.setItem('evo-ejercicios', JSON.stringify(lista));
    } else {
      errores.push(resEjercicios.reason?.message || 'No pudimos cargar los ejercicios.');
    }

    if (errores.length) setError(errores[0]);
    setCargando(false);
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return ejercicios.filter((e) => {
      if (q && !e.nombre.toLowerCase().includes(q)) return false;
      if (grupo !== 'Todo' && e.grupo_muscular !== grupo) return false;
      if (equipo !== 'Todo' && e.equipo !== equipo) return false;
      return true;
    });
  }, [ejercicios, busqueda, grupo, equipo]);

  const rutinasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return rutinas;
    return rutinas.filter((r) =>
      `${r.nombre} ${r.descripcion || ''}`.toLowerCase().includes(q),
    );
  }, [rutinas, busqueda]);

  async function crearEjercicio(e) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await api.post('/api/ejercicios/personalizados', nuevo);
      setEjercicios((actual) => {
        const siguiente = [...actual, res.ejercicio];
        localStorage.setItem('evo-ejercicios', JSON.stringify(siguiente));
        return siguiente;
      });
      setNuevo({ nombre: '', grupo_muscular: 'Pecho', equipo: 'Mancuernas' });
      setSheetCrear(false);
      mostrarAviso('Ejercicio personalizado creado.', 'success');
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <AppLayout>
      <div className="page-header__top">
        <Logo size={26} />
        <span className="tiny" style={{ color: '#7f7f7f' }}>
          {rutinas.length} rutinas
        </span>
      </div>
      <header className="page-header">
        <div className="row between">
          <Eyebrow>03 / RUTINAS</Eyebrow>
          <button type="button" className="btn btn--text" onClick={() => navigate('/tecnica')}>
            VER CÓMO SE HACE
          </button>
        </div>
        <h1 className="h1 mt-8">TUS RUTINAS</h1>
        <p className="muted">Todo lo que necesitas para entrenar a tu ritmo.</p>
      </header>

      <div className="search">
        <IconSearch />
        <input
          className="input"
          placeholder="Buscar ejercicio o rutina"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      <div className="chips mb-12">
        <button type="button" className={`chip ${grupo !== 'Todo' ? 'chip--active' : ''}`} onClick={() => setSheetFiltro('grupo')}>
          Músculo · {grupo}
        </button>
        <button type="button" className={`chip ${equipo !== 'Todo' ? 'chip--active' : ''}`} onClick={() => setSheetFiltro('equipo')}>
          Equipo · {equipo}
        </button>
        {(grupo !== 'Todo' || equipo !== 'Todo') && (
          <button
            type="button"
            className="chip"
            onClick={() => {
              setGrupo('Todo');
              setEquipo('Todo');
            }}
          >
            Limpiar
          </button>
        )}
      </div>

      <div className="section-label">
        <span>MIS RUTINAS</span>
        <span>{rutinasFiltradas.length}</span>
      </div>

      {cargando && rutinas.length === 0 && <div className="skeleton" />}
      {!cargando && rutinas.length === 0 && (
        <div className="empty">
          <p>{error || 'Aún no tienes rutinas guardadas.'}</p>
          <Button className="mt-16" variant="secondary" size="sm" onClick={cargar}>
            REINTENTAR
          </Button>
        </div>
      )}
      {!cargando && rutinas.length > 0 && rutinasFiltradas.length === 0 && (
        <p className="muted mb-12">No encontramos rutinas con “{busqueda.trim()}”.</p>
      )}

      {rutinasFiltradas.map((r) => (
        <Card key={r.id} className="card--tight">
          <div
            className="routine-row"
            style={{ borderBottom: abierta === r.id ? '1px solid #262626' : 'none' }}
            onClick={() => setAbierta(abierta === r.id ? null : r.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setAbierta(abierta === r.id ? null : r.id)}
          >
            <div>
              <div className="routine-row__name">{r.nombre}</div>
              <div className="tiny mt-8" style={{ color: '#8b8b8b' }}>
                {r.total_ejercicios} ejercicios · {r.total_series} series
              </div>
            </div>
            <span className="arrow" style={{ transform: abierta === r.id ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}>
              <IconChevron />
            </span>
          </div>
          {abierta === r.id && (
            <div className="mt-8">
              {r.ejercicios.map((e) => (
                <div key={e.ejercicio_id} className="exercise-row">
                  <div>
                    <div className="exercise-row__name">{e.nombre}</div>
                    <div className="tiny mt-8" style={{ color: '#808080' }}>
                      {e.grupo_muscular} · {e.equipo} · {e.series_objetivo} × {e.reps_objetivo}
                    </div>
                  </div>
                  <span className="pill">{e.peso_inicial} kg</span>
                </div>
              ))}
              <Button
                className="mt-12"
                size="sm"
                onClick={() => navigate(`/entrenar?rutina=${r.id}`)}
              >
                EMPEZAR
              </Button>
            </div>
          )}
          <Origen tidb={['rutinas', 'rutina_ejercicios', 'ejercicios']} />
        </Card>
      ))}

      <div className="section-label">
        <span>EJERCICIOS</span>
        <span>{filtrados.length}</span>
      </div>

      <Card className="card--tight">
        {filtrados.slice(0, 40).map((e) => (
          <div key={`${e.id}-${e.nombre}`} className="exercise-row">
            <div>
              <div className="exercise-row__name">{e.nombre}</div>
              <div className="tiny mt-8" style={{ color: '#808080' }}>
                {e.grupo_muscular} · {e.equipo}
                {e.categoria === 'personalizado' ? ' · Personalizado' : ''}
              </div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              {e.categoria !== 'personalizado' && (
                <button
                  type="button"
                  className="btn btn--text btn--sm"
                  onClick={() => navigate(`/tecnica/${e.id}`)}
                >
                  CÓMO
                </button>
              )}
              <button
                type="button"
                className="add-btn"
                aria-label={`Añadir ${e.nombre}`}
                onClick={() =>
                  mostrarAviso(`${e.nombre} quedó listo para tu próxima sesión.`, 'success')
                }
              >
                <IconPlus width={18} height={18} />
              </button>
            </div>
          </div>
        ))}
        {filtrados.length === 0 && <p className="muted center">No encontramos ejercicios con esos filtros.</p>}
        <Origen tidb={['ejercicios']} mongo={['ejercicios_personalizados']} />
      </Card>

      <Button variant="secondary" onClick={() => setSheetCrear(true)}>
        + CREAR EJERCICIO
      </Button>

      <Sheet open={sheetFiltro === 'grupo'} onClose={() => setSheetFiltro(null)} title="Filtrar por músculo">
        {GRUPOS.map((g) => (
          <button
            key={g}
            type="button"
            className={`option ${grupo === g ? 'option--active' : ''}`}
            onClick={() => {
              setGrupo(g);
              setSheetFiltro(null);
            }}
          >
            {g}
          </button>
        ))}
      </Sheet>

      <Sheet open={sheetFiltro === 'equipo'} onClose={() => setSheetFiltro(null)} title="Filtrar por equipo">
        {EQUIPOS.map((eq) => (
          <button
            key={eq}
            type="button"
            className={`option ${equipo === eq ? 'option--active' : ''}`}
            onClick={() => {
              setEquipo(eq);
              setSheetFiltro(null);
            }}
          >
            {eq}
          </button>
        ))}
      </Sheet>

      <Sheet open={sheetCrear} onClose={() => setSheetCrear(false)} title="Crear ejercicio">
        <form onSubmit={crearEjercicio}>
          <Field label="NOMBRE DEL EJERCICIO">
            <Input
              value={nuevo.nombre}
              onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
              placeholder="Ej. Press Arnold"
              required
            />
          </Field>
          <Field label="GRUPO MUSCULAR">
            <Select
              value={nuevo.grupo_muscular}
              onChange={(e) => setNuevo({ ...nuevo, grupo_muscular: e.target.value })}
            >
              {GRUPOS.filter((g) => g !== 'Todo').map((g) => (
                <option key={g}>{g}</option>
              ))}
            </Select>
          </Field>
          <Field label="EQUIPO">
            <Select
              value={nuevo.equipo}
              onChange={(e) => setNuevo({ ...nuevo, equipo: e.target.value })}
            >
              {EQUIPOS.filter((eq) => eq !== 'Todo').map((eq) => (
                <option key={eq}>{eq}</option>
              ))}
            </Select>
          </Field>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'GUARDANDO…' : 'CREAR EJERCICIO'}
          </Button>
          <p className="account-note">Se guarda en TiDB y se replica en MongoDB para tu rutina.</p>
        </form>
      </Sheet>
    </AppLayout>
  );
}
