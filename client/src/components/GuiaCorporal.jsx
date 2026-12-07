import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Eyebrow } from '../components/ui.jsx';
import { IconCheck } from '../components/Icons.jsx';
import {
  SENSACIONES,
  ZONAS_CUERPO,
  generarRecomendaciones,
  nombreZona,
} from '../lib/recomendaciones.js';

const ESPEJO = 'translate(200 0) scale(-1 1)';

const CABEZA = 'M100 7 C108 7 113 13 113 22 C113 31 108 38 100 38 C92 38 87 31 87 22 C87 13 92 7 100 7 Z';
const CUELLO = 'M93 36 L107 36 L110 51 L90 51 Z';
const TORSO =
  'M100 49 C84 49 70 56 65 69 C62 82 66 101 73 115 C75 129 79 141 84 151 C90 156 110 156 116 151 C121 141 125 129 127 115 C134 101 138 82 135 69 C130 56 116 49 100 49 Z';
const BRAZO =
  'M65 68 C55 70 49 80 50 94 C51 107 54 120 57 132 C58 141 61 149 65 153 L70 149 C67 136 66 123 65 109 C64 95 66 81 72 72 Z';
const PIERNA =
  'M84 151 C78 165 78 183 82 202 C85 216 87 230 86 245 C85 258 83 271 86 280 L98 280 C99 267 98 254 99 241 C100 226 99 211 98 196 C97 178 97 163 100 151 C94 156 89 156 84 151 Z';

const DETALLES = {
  frente: [
    'M100 66 L100 139',
    'M100 66 C92 64 84 66 77 71',
    'M77 71 C73 82 75 94 82 103',
    'M84 109 C91 112 96 112 100 109',
    'M85 121 C91 124 96 124 100 121',
    'M87 133 C92 136 96 136 100 133',
  ],
  espalda: [
    'M100 66 L100 143',
    'M96 72 C88 76 82 84 80 94',
    'M80 94 C84 106 89 116 94 123',
    'M87 131 C92 134 96 134 100 131',
  ],
};

function colorDe(valores = {}) {
  const entries = Object.entries(valores);
  if (!entries.length) return null;
  const [sensacion] = entries.sort((a, b) => Number(b[1]) - Number(a[1]))[0];
  return SENSACIONES.find((s) => s.id === sensacion)?.color || 'var(--accent)';
}

function Silueta({ vista }) {
  return (
    <g className="cuerpo-silueta">
      <path d={CABEZA} />
      <path d={CUELLO} />
      <path d={TORSO} />
      <path d={BRAZO} />
      <path d={BRAZO} transform={ESPEJO} />
      <path d={PIERNA} />
      <path d={PIERNA} transform={ESPEJO} />
      {DETALLES[vista].map((d) => (
        <path key={d} className="cuerpo-detalle" d={d} />
      ))}
      {DETALLES[vista].map((d) => (
        <path key={`${d}-espejo`} className="cuerpo-detalle" d={d} transform={ESPEJO} />
      ))}
    </g>
  );
}

function Zona({ d, color, etiqueta, onSelect }) {
  return (
    <g
      className="cuerpo-zona"
      role="button"
      tabIndex={0}
      aria-label={etiqueta}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <path d={d} fill={color} />
      <path d={d} transform={ESPEJO} fill={color} />
    </g>
  );
}

export default function GuiaCorporal({ ejercicio, ficha }) {
  const [vista, setVista] = useState('frente');
  const [sensacion, setSensacion] = useState('estimulo');
  const [intensidad, setIntensidad] = useState(5);
  const [selecciones, setSelecciones] = useState({});

  const recomendaciones = useMemo(
    () =>
      generarRecomendaciones({
        grupo: ejercicio?.grupo_muscular,
        ficha,
        selecciones,
      }),
    [ejercicio, ficha, selecciones],
  );

  function alternar(zonaId) {
    setSelecciones((antes) => {
      const actual = { ...(antes[zonaId] || {}) };
      actual[sensacion] = actual[sensacion] === intensidad ? 0 : intensidad;
      return { ...antes, [zonaId]: actual };
    });
  }

  const marcadas = Object.entries(selecciones).flatMap(([zonaId, valores]) =>
    Object.entries(valores || {})
      .filter(([, valor]) => Number(valor) > 0)
      .map(([sens, valor]) => ({ zonaId, sens, valor })),
  );

  return (
    <>
      <Card className="mb-12">
        <Eyebrow>AYUDA PARA ESTE EJERCICIO</Eyebrow>
        <h2 className="h2 mt-8">CUÉNTAME CÓMO TE SIENTES</h2>
        <p className="muted mt-8">
          Marca dónde sientes estímulo, dolor o tensión. Ajustaremos la guía sin juzgar ni exigir más.
        </p>

        <span className="eyebrow mt-16">SENSACIÓN</span>
        <div className="tecnica-opciones mt-8">
          {SENSACIONES.map((opcion) => (
            <button
              key={opcion.id}
              type="button"
              className={`chip ${sensacion === opcion.id ? 'chip--active' : ''}`}
              onClick={() => setSensacion(opcion.id)}
            >
              {opcion.etiqueta}
            </button>
          ))}
        </div>

        <div className="cuerpo-intensidad mt-16">
          <div className="row">
            <span className="eyebrow">INTENSIDAD</span>
            <strong>{intensidad}/10</strong>
          </div>
          <input
            type="range"
            min="1"
            max="10"
            value={intensidad}
            aria-label="Intensidad de la sensación"
            onChange={(e) => setIntensidad(Number(e.target.value))}
          />
        </div>

        <div className="tecnica-opciones mt-16">
          {['frente', 'espalda'].map((opcion) => (
            <button
              key={opcion}
              type="button"
              className={`chip ${vista === opcion ? 'chip--active' : ''}`}
              onClick={() => setVista(opcion)}
            >
              {opcion.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="cuerpo-map mt-12">
          <svg viewBox="0 0 200 290" role="img" aria-label={`Mapa corporal de ${vista}`}>
            <Silueta vista={vista} />
            {ZONAS_CUERPO.filter((z) => z.vistas[vista]).map((zona) => {
              const color = colorDe(selecciones[zona.id]) || 'var(--surface)';
              return zona.vistas[vista].map((d, i) => (
                <Zona
                  key={`${zona.id}-${i}`}
                  d={d}
                  color={color}
                  etiqueta={`${zona.nombre}: marcar ${sensacion}`}
                  onSelect={() => alternar(zona.id)}
                />
              ));
            })}
          </svg>
        </div>
        <div className="row gap-8 mt-8">
          <span className="eyebrow grow">TOCA UNA ZONA PARA MARCARLA</span>
          <Button size="sm" variant="secondary" onClick={() => setSelecciones({})}>
            LIMPIAR
          </Button>
        </div>
      </Card>

      {marcadas.length > 0 && (
        <Card className="mb-12">
          <Eyebrow>TUS MARCAS</Eyebrow>
          <div className="cuerpo-marcas mt-8">
            {marcadas.map(({ zonaId, sens, valor }) => (
              <span key={`${zonaId}-${sens}`} className="pill pill--green">
                {nombreZona(zonaId)} · {sens.toUpperCase()} {valor}/10
              </span>
            ))}
          </div>
        </Card>
      )}

      <Card className="mb-12">
        <Eyebrow>RECOMENDACIONES PARA TI</Eyebrow>
        <ul className="tecnica-puntos mt-12">
          {recomendaciones.map((rec) => (
            <li key={`${rec.titulo}-${rec.texto}`}>
              <IconCheck />
              <div>
                <strong>{rec.titulo}</strong>
                <span className="muted">{rec.texto}</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <Eyebrow className="black">¿QUIERES LA DEMO Y LA CÁMARA?</Eyebrow>
        <p className="mt-8">
          El plan premium incluye “VER CÓMO SE HACE” y el análisis de técnica con cámara.
        </p>
        <Link className="btn btn--primary btn--full mt-12" to="/perfil">
          VER PLAN PREMIUM
        </Link>
      </Card>
    </>
  );
}
