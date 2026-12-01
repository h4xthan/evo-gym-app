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

function colorDe(valores = {}) {
  const entries = Object.entries(valores);
  if (!entries.length) return null;
  const [sensacion] = entries.sort((a, b) => Number(b[1]) - Number(a[1]))[0];
  return SENSACIONES.find((s) => s.id === sensacion)?.color || '#AFFA01';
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
          <svg viewBox="0 0 200 300" role="img" aria-label={`Mapa corporal de ${vista}`}>
            <circle className="cuerpo-base" cx="100" cy="26" r="13" />
            <line className="cuerpo-base" x1="100" y1="42" x2="100" y2="142" />
            <line className="cuerpo-base" x1="66" y1="64" x2="52" y2="128" />
            <line className="cuerpo-base" x1="134" y1="64" x2="148" y2="128" />
            <line className="cuerpo-base" x1="100" y1="142" x2="78" y2="224" />
            <line className="cuerpo-base" x1="100" y1="142" x2="122" y2="224" />
            <line className="cuerpo-base" x1="78" y1="224" x2="76" y2="270" />
            <line className="cuerpo-base" x1="122" y1="224" x2="124" y2="270" />

            {ZONAS_CUERPO.filter((z) => z.vistas[vista]).map((zona) => {
              const color = colorDe(selecciones[zona.id]) || '#1C1C1C';
              return zona.vistas[vista].map(([cx, cy, rx, ry], i) => (
                <g
                  key={`${zona.id}-${i}`}
                  className="cuerpo-zona"
                  role="button"
                  tabIndex={0}
                  aria-label={`${zona.nombre}: marcar ${sensacion}`}
                  onClick={() => alternar(zona.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      alternar(zona.id);
                    }
                  }}
                >
                  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={color} />
                  {color !== '#1C1C1C' && (
                    <text x={cx} y={cy + 3} textAnchor="middle">
                      {selecciones[zona.id][
                        Object.entries(selecciones[zona.id]).sort(
                          (a, b) => Number(b[1]) - Number(a[1]),
                        )[0][0]
                      ]}
                    </text>
                  )}
                </g>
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
