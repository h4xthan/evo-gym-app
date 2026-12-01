# EVO · Evoluciona a tu ritmo

PWA de seguimiento de entrenamientos cuyo diferenciador es **mantener la constancia del usuario** con psicología conductual y **detección de abandono**. Demo funcional con arquitectura híbrida **TiDB Cloud (SQL) + MongoDB (NoSQL)**, tolerancia a fallos y offline-first.

> Proyecto universitario · Universidad Politécnica de Sinaloa · Grupo TI 7-1

## Stack y estructura

- **Frontend:** React 18 + Vite, React Router, `vite-plugin-pwa` (Workbox), `idb`, `@fontsource/montserrat`.
- **Backend:** Node.js + Express, `mysql2/promise` (TiDB), `mongoose` (MongoDB), `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`, `node-cron`.
- **Bases:** TiDB Cloud (TLS, puerto 4000) y MongoDB Atlas, o MySQL 8 + MongoDB en Docker cambiando solo variables de entorno.

```
evo-gym-app/
  client/   React + Vite + PWA   (src/{pages,components,context,lib,styles})
  server/   Express              (src/{routes,services,db,jobs,middleware}, scripts/)
  scripts/generate-icons.mjs
  docker-compose.yml             MySQL 8 (3307) + MongoDB 7 (27017)
  .env.example
  evidencias/                    Capturas de pruebas de tolerancia
```

## Puesta en marcha

Requisitos: Node.js 20+, npm 9+, Docker (modo local) o credenciales TiDB Cloud / Atlas.

```bash
npm install
cp .env.example server/.env
docker compose up -d
```

En `server/.env` para el modo local:

```env
TIDB_HOST=127.0.0.1
TIDB_PORT=3307
TIDB_USER=evo
TIDB_PASSWORD=evo
TIDB_DB=evo
TIDB_SSL=false
MONGO_URI=mongodb://127.0.0.1:27017/evo
PORT=4000
JWT_SECRET=evo-demo-secret-local
```

Carga datos demo y arranca:

```bash
npm run seed
npm run dev
```

- Cliente: `http://localhost:5173`
- API: `http://localhost:4000`
- Health: `http://localhost:4000/health`

Para probar la cámara desde el celular, levanta el cliente con HTTPS:

```bash
npm run dev:https
# abre https://<IP-de-la-laptop>:5173 y acepta el certificado autofirmado
```

El navegador bloquea `getUserMedia` en `http://<IP>`; sólo lo permite en `localhost` o en HTTPS. Si el celular no confía en el certificado autofirmado, usa un túnel con certificado válido (por ejemplo, Cloudflare Tunnel/ngrok) apuntando a `5173`.

Producción local (Express sirve el build):

```bash
npm run build
npm start
# http://localhost:4000
```

### Despliegue con TiDB Cloud + MongoDB Atlas

La app desplegada **no usa valores de ejemplo**: con `NODE_ENV=production` el servidor se niega a arrancar si `JWT_SECRET`/`CORS_ORIGIN` siguen siendo de demo, si TiDB apunta a `localhost` o si `MONGO_URI` no es de Atlas. Configura estos secretos en el hosting (o en `server/.env` local) y nunca los subas al repositorio:

```env
NODE_ENV=production
TIDB_HOST=gateway01....tidbcloud.com
TIDB_PORT=4000
TIDB_USER=....root
TIDB_PASSWORD=...
TIDB_DB=evo
TIDB_SSL=true
MONGO_URI=mongodb+srv://usuario:password@cluster....mongodb.net/evo?retryWrites=true&w=majority
JWT_SECRET=secreto-largo-y-aleatorio
CORS_ORIGIN=https://tu-dominio-real
EVO_DEMO_FALLOS=true
EVO_AUTO_SEED=false
```

`EVO_DEMO_FALLOS=true` habilita el panel de caídas controladas. Sin esa variable, los botones no aparecen. `EVO_AUTO_SEED=true` siembra la demo automáticamente **sólo si no hay usuarios**; en reinicios posteriores no borra nada. `npm run seed` sigue siendo destructivo y debe usarse manualmente sólo si quieres resetear la demo.

### Despliegue en Render

El repo incluye `render.yaml` con un único **Web Service** en la raíz: Render ejecuta `npm ci --include=dev && npm run build` y luego `npm start`; Express sirve el cliente compilado y la API en el mismo dominio HTTPS. El flag `--include=dev` es necesario porque `NODE_ENV=production` hace que `npm ci` omita `vite` y el resto de dependencias de build.

1. Sube a GitHub todo el proyecto excepto `.env`, `node_modules/`, `dist/` y `backups/` (`.gitignore` ya los excluye).
2. En Render: **New → Blueprint → Select repository → rama `main`**. El nombre del servicio será `evo-gym-app`.
3. Completa las variables marcadas para ingreso manual: `TIDB_HOST`, `TIDB_USER`, `TIDB_PASSWORD`, `MONGO_URI`, `JWT_SECRET` y `CORS_ORIGIN` con la URL exacta que te dé Render (`https://evo-gym-app.onrender.com`, o tu dominio personalizado).
4. En TiDB Cloud y MongoDB Atlas abre el acceso desde Render. Para una demo académica puedes usar `0.0.0.0/0` temporalmente en Atlas; restringe después.
5. Espera a que `https://<tu-url>/health` responda con `{"tidb":true,"mongodb":true,"status":"ok"}`.
6. `render.yaml` incluye `EVO_AUTO_SEED=true`: el primer arranque con la base vacía ejecuta el seed y los reinicios posteriores conservan sesiones, riesgo, premium y fallos controlados. Si prefieres hacerlo manual, pon la variable en `false` y ejecuta `npm run seed` en local exportando las variables cloud. Es destructivo; sólo hazlo sobre una base de demostración.
7. Espera a que el log muestre `Seed completado` la primera vez —o `[Seed] ya existen datos` en reinicios— y a que `/health` responda `{"tidb":true,"mongodb":true,"status":"ok"}`.
8. Prueba login con `alex@evo.app` / `Demo1234!`, instala la PWA, abre `/tecnica` con cámara y activa el panel de 5 toques en Perfil.

El blueprint usa `plan: free`. El servicio gratuito se duerme tras 15 minutos de inactividad y tarda alrededor de un minuto en despertar; para la revisión puedes cambiar `plan` a `0.5c-512mb` o visitar `/health` justo antes de mostrarlo.

## Cuentas demo

| Cuenta | Contraseña | Perfil | Riesgo esperado |
|---|---|---|---|
| `alex@evo.app` | `Demo1234!` | Constante · racha 4 semanas · premium | bajo |
| `marta@evo.app` | `Demo1234!` | Bajó un poco el ritmo · sin premium | medio (~45) |
| `luis@evo.app` | `Demo1234!` | Enfriándose · sin premium | alto (~60-70) |
| `sofia@evo.app` | `Demo1234!` | Ausente (14+ días) · sin premium | crítico |
| `ana@evo.app` | `Demo1234!` | Compañera de Alex · sin premium | bajo |

**Panel de demo oculto:** en **Perfil**, toca **5 veces el logo EVO**. Permite cambiar entre *Constante*, *Ritmo medio*, *Enfriándose* y *Ausente* y recalcular el riesgo al instante. Antes de provocar una caída controlada se guarda automáticamente un snapshot JSON de ambas bases en `backups/` (últimas 4 copias); la compra simulada de premium habilita la demo y la cámara en `/tecnica`.

## Pantallas

| Ruta | Pantalla |
|---|---|
| `/` | Bienvenida |
| `/onboarding` | Onboarding de 3 pasos |
| `/entrar`, `/login` | Login y registro |
| `/inicio` | Inicio: racha, identidad, sesión de hoy, compañero |
| `/rutinas` | Rutinas, búsqueda, filtros y ejercicios |
| `/entrenar` | Selección de rutina, creación de rutina y sesión activa |
| `/resumen/:id` | Resumen, PRs, racha e identidad |
| `/progreso` | Volumen, evolución, PRs, balance muscular y peso |
| `/companero` | Meta compartida, mensajes y actividad |
| `/regreso` | Plan de rescate / Vuelta suave |
| `/perfil` | Datos, títulos, ajustes, premium, historial de técnica y panel demo |
| `/tecnica` | Catálogo de ejercicios no personalizados |
| `/tecnica/:id` | Premium: cómo se hace + cámara · Sin premium: mapa corporal y recomendaciones |

Notas de `/entrenar`: al abrir sin parámetros muestra un selector con rutinas predeterminadas y rutinas creadas por el usuario, con opción **CREAR RUTINA**. Inicio/Rutinas abren directo con `/entrenar?rutina=<id>` y Vuelta suave usa `/entrenar?regreso=1`, por lo que omiten el selector. Durante la sesión activa se oculta la navegación inferior; **SALIR** pide confirmación y descarta la sesión sin modificar la rutina. **TERMINAR RUTINA** guarda solo la sesión: pesos y reps quedan en `workout_logs` y `resumen_sesion`; la rutina original no cambia.

Notas de `/tecnica`: es un modo independiente. Cada ejercicio del catálogo tiene **VER CÓMO SE HACE** y **ANALIZAR MI TÉCNICA**. El usuario elige 30/60/90/120 s y vista lateral/frontal; MediaPipe Pose Landmarker analiza los landmarks en vivo pero no muestra correcciones hasta terminar. No se graba ni sube video. En celular requiere HTTPS y permiso de cámara. El stream se adjunta después de montar el `<video>` y se espera a `readyState >= 2` con `videoWidth/videoHeight > 0` antes de llamar a `detectForVideo`; las marcas de tiempo son monótonas y el delegate es CPU. Los cuadros sin imagen válida se omiten; si el landmarker falla 15 veces seguidas, la sesión se finaliza con confiabilidad baja y mensajes preventivos, sin mostrar “El analizador dejó de responder”. El resultado queda en `analisis_tecnica` y se consulta desde Perfil/Progreso. La confianza ya no depende sólo de la visibilidad: primero se detecta cada ciclo completo cerrado→pico→cerrado y después se puntúa cada repetición de 0 a 100. `precision_pct` es el promedio de esos puntajes, no una proporción de cuadros. `client/src/lib/criterios.js` define 19 patrones por familia biomecánica: `θ` interno (180° extendido, 90° flexionado), `φ` de elevación/abducción, normalización por distancias corporales, vista lateral para codo/rodilla/bisagra y frontal para abducción; máquinas y vistas parciales se marcan como `limitado`. `pose.js` fija el lado con histerésis, descarta saltos >55°, calibra el rango con percentiles 5–95, invierte la señal en patrones de flexión y usa umbrales relativos con confirmación de 2 cuadros; si no aparece ciclo a los 7 s y 14 s relaja los umbrales. Cada repetición pondera 25 % amplitud, 20 % continuidad, 10 % pico único, 20 % estabilidad, 20 % técnica y 5 % ritmo, con umbrales mínimos por familia. El resultado muestra **VÁLIDAS / DETECTADAS** y todas las repeticiones como `BIEN` o `A MEJORAR`, con puntaje, duración y tips en **REPETICIÓN A REPETICIÓN**; el backend guarda `repeticiones_detectadas`, `limitado`, `codigos` y `duracion_seg`. Con movimientos al azar el resultado es `confiabilidad: baja`, precisión baja y mensajes preventivos por familia.

**Premium en técnica:** `esPremium()` consulta la última fila de `suscripciones` y exige `estado = 'activa'`. Solo premium ve **VER CÓMO SE HACE** y **ANALIZAR MI TÉCNICA**. Los usuarios sin premium ven **AYUDA**, eligen dolor/estímulo/tensión e intensidad 0–10 sobre un mapa corporal de frente/espalda y reciben recomendaciones preventivas por reglas locales (`client/src/lib/recomendaciones.js`). El seed deja a Alex como premium y a los demás perfiles como no premium.

**Respaldos:** cada usuario descarga su propio JSON con **RESPALDO DE MIS DATOS · DESCARGAR JSON** (`GET /api/respaldo`, parcial si MongoDB cae). Además, `POST /api/demo/fallas` con `accion: 'caer'` escribe antes un snapshot completo de TiDB y MongoDB en `backups/snapshot-*.json`, conserva las 4 copias más recientes y omite hashes de contraseña. La respuesta incluye `respaldo` con el nombre del archivo y el toast lo muestra en Perfil.

## API

Prefijo `/api`, JWT de 2 h (`Authorization: Bearer <token>`).

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/registro` | Alta de usuario (bcrypt) |
| POST | `/api/auth/login` · `/login` | Login (solo TiDB) |
| GET/PUT | `/api/perfil` | Perfil, títulos, racha, consentimientos |
| GET | `/api/ejercicios` | Catálogo con filtros (`id`, `catalogo=1`) |
| POST | `/api/ejercicios/personalizados` | Ejercicio propio |
| GET/POST | `/api/tecnica` | Historial / alta idempotente de análisis (`analisis_id`) |
| GET | `/api/tecnica/:id` | Detalle de un análisis |
| GET/POST | `/api/rutinas` | Rutinas y ejercicios |
| POST | `/api/sesiones` | Guardado idempotente por `log_id` |
| GET | `/api/sesiones/:id/resumen` | Resumen + racha + log |
| GET | `/api/inicio` | Datos de Inicio |
| GET | `/api/progreso` | Volumen, PRs, balance, peso |
| GET/POST | `/api/companero` | Pareja / cambiar pareja |
| GET | `/api/companero/sugerencias` | Sugerencias por meta y nivel |
| GET/POST | `/api/companero/mensajes` | Mensajes |
| GET | `/api/riesgo` | Último riesgo + factores |
| POST | `/api/riesgo/recalcular` | Cálculo bajo demanda |
| GET | `/api/riesgo/regreso` | Plan de rescate |
| POST | `/api/riesgo/regreso/aceptar` | Pausa la racha |
| POST | `/api/riesgo/regreso/ajustar` | Ajusta meta semanal |
| POST | `/api/compras` | Premium simulado con transacción |
| GET | `/api/respaldo` | JSON del usuario autenticado |
| GET | `/health` | `{ tidb, mongodb, status }` |
| GET/POST | `/api/demo/perfiles` · `/api/demo/perfil` | Panel de demo |
| GET/POST | `/api/demo/fallas/estado` · `/api/demo/fallas` | Caídas controladas con snapshot previo |

## Datos

**TiDB (`evo`):** `usuarios`, `suscripciones`, `ejercicios`, `rutinas`, `rutina_ejercicios`, `parejas_responsabilidad`, `rachas`, `titulos`, `hitos`, `resumen_sesion` (`log_id` único, índice `usuario_id+fecha_inicio`), `riesgo_abandono`, `intervenciones`, `consentimientos`.

**MongoDB (`evo`):** `workout_logs`, `ejercicios_personalizados`, `feed_actividad`, `mensajes_companeros`, `eventos_comportamiento`, `metricas_corporales`, `analisis_tecnica`.

Los documentos guardan `usuario_id` y `ejercicio_id` de TiDB; la integridad se valida en el backend. La demo usa **doble escritura idempotente** en lugar de Change Streams: primero TiDB, luego MongoDB; si Mongo falla, el resumen queda guardado y la respuesta indica `degradado: true, log_guardado: false`.

## Lógica de negocio

### Racha flexible
Semana ISO. La semana actual cuenta al alcanzar la meta; una semana cerrada con `meta − 1` consume la gracia disponible. En pausa la racha se congela. Títulos: Iniciado (1), Constante (4), Disciplinado (8), Imparable (12), EVO (24).

### Detección de abandono
`server/services/abandono.js` implementa los seis indicadores del documento: recencia (30), frecuencia (25), duración (15), completitud (15), horario (10) y social (5). Niveles: bajo < 30, medio 30–59, alto 60–79, crítico ≥ 80 o ≥ 14 días sin entrenar; `sin_datos` con menos de 2 sesiones. Devuelve los 3 factores principales. Se ejecuta a diario con `node-cron` y bajo demanda.

### Intervenciones y Vuelta suave
Medio → sesión mínima; alto → pantalla `/regreso`; crítico → Vuelta suave al 65 % de la carga habitual y 2 series por ejercicio, con racha en pausa. Cada intervención se registra en `intervenciones`.

### Análisis de técnica
`@mediapipe/tasks-vision` usa el modelo local `pose_landmarker_lite.task` y WASM local. El cliente detecta repeticiones con un analizador por familia biomecánica (`criterios.js` + `pose.js`) y revisa amplitud, continuidad, pico único, estabilidad, técnica y ritmo. El resultado es diferido: durante la captura no aparecen correcciones; al terminar se muestran mensajes preventivos y se guarda con `analisis_id` UUID. El backend valida el ejercicio en TiDB y rechaza `categoria='personalizado'` con `EJERCICIO_NO_ANALIZABLE`. Si no hay red o MongoDB está caído, el resultado entra en la cola de IndexedDB y se sincroniza con `sincronizado_desde: 'offline'`. El análisis es orientativo en máquinas, vistas parciales y gestos ocluidos; no corrige en vivo ni sustituye a un entrenador.

## Tolerancia a fallos (pruebas A y B)

Conexiones independientes: pool `mysql2` con `connectTimeout: 4000` y timeout de consulta de 5 s; `mongoose` con `bufferCommands: false`, `serverSelectionTimeoutMS: 3000` y reintento cada 10 s. Si TiDB no está al arrancar, el servidor sigue escuchando, marca la caída y reintenta cada 10 s. Las respuestas de auth, compras y errores incluyen `degradado: !mongoUp`; el cliente consulta `/health` cada 30 s y centraliza el aviso en `AppLayout` (`SystemBanner`).

Los errores 503 llegan con `base: "tidb"` o `base: "mongodb"`, código `TIDB_NO_DISPONIBLE` / `MONGO_NO_DISPONIBLE` y un mensaje distinto por base. El banner y el toast nombran la base afectada; si caen ambas se indica la combinación.

### A · MongoDB caído

```bash
docker stop evo-mongo
```

- `/health` → `{ "tidb": true, "mongodb": false }`
- El **login** y la **compra** desde **Perfil** siguen funcionando porque dependen sólo de TiDB.
- Historial/feed se muestran como no disponibles temporalmente; la app no se cierra.
- Las respuestas de login y compra llegan con `degradado: true` y aparece el banner “Modo degradado…”.

### B · TiDB caído

```bash
docker stop evo-mysql
```

- La compra responde **503** con código `TRANSACCION_NO_COMPLETADA` y el mensaje:
  **“La transacción no se completó y no se realizó ningún cobro. Intenta más tarde.”**
- El login muestra **“Servicio temporalmente no disponible. Tus datos locales siguen a salvo.”**
- La compra también devuelve `degradado` y el banner “Servicio temporalmente no disponible. Reintentando…”.
- La pantalla se mantiene visible y la app no queda en blanco.

Restaurar:

```bash
docker start evo-mongo evo-mysql
```

### Caídas controladas para la demostración

En **Perfil**, toca el logo de EVO 5 veces. Si `EVO_DEMO_FALLOS=true`, aparece el panel **CAÍDAS CONTROLADAS** dentro de **PANEL DE DEMO**. Los botones provocan fallos reales de conexión (no textos decorativos):

- **CAER TiDB**: apunta el pool a `127.0.0.1:1`; `/health` marca `tidb:false`, el login devuelve `TIDB_NO_DISPONIBLE` y la compra devuelve 503 `TRANSACCION_NO_COMPLETADA`.
- **CAER MongoDB**: desconecta Mongoose y usa una URI inválida local con timeout corto; `/health` marca `mongodb:false`, el login/compra siguen funcionando con `degradado:true` y el historial se muestra no disponible.
- **RECUPERAR TiDB / RECUPERAR MongoDB / RECUPERAR AMBAS**: restauran la configuración original y vuelven a conectar.

Verificación automática (requiere servidor corriendo y panel habilitado):

```bash
npm run probar:fallos
```

El script hace login, provoca cada caída, comprueba `/health`, login, compra, historial y respaldo, y al final recupera ambas bases.

## Offline-first y PWA

- Manifest con íconos 192/512 y maskable, `display: standalone`, orientación vertical, tema negro.
- Service worker Workbox: precache del app shell, fuentes, íconos, modelo MediaPipe y WASM; NetworkFirst para API de lectura y Background Sync para `POST /api/sesiones`.
- Las sesiones se guardan primero en IndexedDB con estado pendiente y `log_id` UUID; se sincronizan al volver la red y en el evento `online`. La sincronización es idempotente.
- Los análisis de técnica también se encolan en IndexedDB con `analisis_id` UUID y se reintentan al volver la red; el evento `evo:analisis-sync` muestra el aviso correspondiente.
- Aviso de actualización disponible y pantalla de sesión con indicador “Modo sin conexión · Guardado local”.

## Modo "Mostrar origen de datos"

Interruptor en **Perfil** o parámetro `?origen=1` (por ejemplo, `http://localhost:4000/inicio?origen=1`). Muestra chips **naranja `TiDB · tabla`** y **verde `MongoDB · colección`** en cada bloque de datos: Inicio, Rutinas, Entrenar, Resumen, Progreso, Compañero, Regreso, Perfil y Técnica. La preferencia se guarda en `localStorage` (`evo-origen`). Desactivado por defecto. Las pantallas sin datos de base (Bienvenida, Onboarding, Login) no muestran chips.

## Respaldos

```bash
npm run backup:tidb    # Dumpling / mysqldump
npm run backup:mongo   # mongodump --gzip
```

Guardan en `./backups/` con retención de las últimas 4 copias. Credenciales solo por variables de entorno. `backup:tidb` usa Dumpling en TiDB Cloud y `mysqldump --single-transaction --no-tablespaces` como respaldo local; `backup:mongo` necesita MongoDB Database Tools (`mongodump`). La programación recomendada es semanal (cron del sistema).

### Respaldo del usuario desde la app

En **Perfil → AJUSTES**, el botón **RESPALDO DE MIS DATOS · DESCARGAR JSON** llama a `GET /api/respaldo` con el JWT del usuario y descarga un JSON con:

- **TiDB:** perfil sin hash, suscripciones, pareja, racha, títulos/hitos, resúmenes de sesión, riesgo, intervenciones, consentimientos, rutinas propias y ejercicios personalizados de TiDB.
- **MongoDB:** `workout_logs`, `ejercicios_personalizados`, `feed_actividad`, `mensajes_companeros` (propios o hacia la pareja), `eventos_comportamiento`, `metricas_corporales` y `analisis_tecnica` del usuario.

Si MongoDB está caído, el JSON se descarga igual con `origenes.mongodb:false`, `historial_disponible:false` y la sección `mongodb` vacía; aparece el aviso correspondiente. Si TiDB está caído, no se genera respaldo y se muestra el error por base.

## Scripts

```bash
npm run dev            # cliente + servidor
npm run dev:https      # cliente HTTPS para probar cámara en celular
npm run seed           # datos demo
npm run build          # build del cliente
npm start              # servidor + cliente compilado
npm run icons          # regenerar íconos PWA
npm run backup:tidb
npm run backup:mongo
npm run probar:fallos
docker compose up -d
docker compose down
```
