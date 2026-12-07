# PROMPT PARA EL AGENTE DE CÓDIGO — EVO (PWA)

> Adjunta junto con este prompt: las 4 imágenes de los mockups de Figma, el archivo `Actividad4_Respaldos_y_Alta_Disponibilidad_EVO.docx` y el archivo `deteccion_abandono.py`.

---

## 0. Tu rol y objetivo

Eres un desarrollador full-stack senior. Vas a construir la **demo funcional de EVO**, una **PWA (Progressive Web App)** de seguimiento de entrenamientos de gimnasio (tipo Hevy) cuyo diferenciador es **mantener la constancia del usuario** con psicología conductual y **detección de abandono**. Es un proyecto universitario (Universidad Politécnica de Sinaloa, grupo TI 7-1) que debe demostrar una **arquitectura de datos híbrida: TiDB Cloud (SQL) + MongoDB (NoSQL)**, con **tolerancia a fallos** y **offline-first**.

Prioridades, en orden: (1) que funcione de punta a punta en una demo, (2) que se parezca a los mockups, (3) que la arquitectura híbrida y la tolerancia a fallos sean demostrables, (4) código limpio y documentado. Antes de escribir código, **lee el docx y mira las imágenes**, y respóndeme con un plan breve y las dudas que tengas. No inventes funcionalidades fuera de este documento.

## 1. Concepto del producto

- **Nombre:** EVO. Eslogan: "Evoluciona a tu ritmo". Idioma de la interfaz: **español**.
- **Problema:** las apps de gimnasio registran pero no sostienen el hábito; el usuario se motiva unos días y abandona.
- **Mecánicas centrales (las 4 que usaremos):**
  1. **Racha flexible** por semanas (no por días), con 1 día de gracia por semana y pausa sin penalización.
  2. **Identidad:** el usuario elige quién quiere ser y recibe títulos y mensajes ("Ya eres alguien que entrena 3 veces por semana").
  3. **Compañero de responsabilidad:** emparejado con otro usuario, con meta compartida y mensajes de ánimo.
  4. **Progreso visible:** hitos cercanos, PRs celebrados, gráficas.
- **Diferenciador:** **detección de abandono + plan de rescate** ("Vuelta suave").
- **Ética:** sin patrones adictivos, sin culpa, sin rojo agresivo. Los mensajes siempre son amables.

## 2. Stack requerido

- **Frontend:** React + Vite + `vite-plugin-pwa` (Workbox). Enrutador: React Router. Estado simple (Context/Zustand). Gráficas: SVG propio o `recharts`. **Mobile-first** (viewport base 390×844) y usable en escritorio centrando la app en un contenedor de ancho máximo 430 px.
- **Backend:** Node.js + Express, `mysql2/promise` (TiDB), `mongoose` (MongoDB), `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`.
- **Bases de datos:** TiDB Cloud (conexión TLS, puerto 4000) y MongoDB Atlas. Debe poder correr **también en local** (MySQL/TiDB local o contenedor y MongoDB en Docker) cambiando solo variables de entorno. Incluye `docker-compose.yml` para el modo local.
- **Offline:** IndexedDB con la librería `idb` para la cola de entrenamientos pendientes.
- **Fuente:** Montserrat (títulos en ExtraBold Italic, MAYÚSCULAS; cuerpo en Medium/Regular). **Aloja la fuente localmente** (`@fontsource/montserrat`) para que funcione sin conexión.
- Estructura: monorepo con `/client` y `/server`, `README.md` con instrucciones de instalación y de la demo.

## 3. Identidad visual (OBLIGATORIO — usar solo esta paleta)

Estilo: deportivo, oscuro, enérgico, tipografía fuerte, esquinas de 16 px, cuadrícula de 8 px, sin sombras fuertes (el contraste entre negro y gris crea la profundidad).

```css
:root {
  --evo-black:      #000000;  /* fondo principal de pantallas */
  --evo-black-88:   #1C1C1C;  /* tarjetas, superficies, barra inferior */
  --evo-green:      #AFFA01;  /* acento principal: botones primarios, racha, progreso, ítem activo */
  --evo-green-40:   #CFED89;  /* acento secundario: selección, chips, barras rellenas suaves */
  --evo-white:      #FFFFFF;  /* texto principal e iconos */
  --radius: 16px;
}
```

Reglas: texto sobre botones verdes en **negro**. Estados seleccionados en `--evo-green-40` con texto negro. Barras de progreso: pista `#2a2a2a`, relleno `--evo-green`. Las alertas suaves usan verde claro o blanco; **nunca rojo**. Etiquetas pequeñas ("PASO 01 DE 03", "RACHA FLEXIBLE") en verde, mayúsculas, tamaño 10–11 px con letter-spacing. Barra de navegación inferior fija (#1C1C1C) con 5 pestañas: **Inicio, Rutinas, Entrenar (botón central cuadrado verde con "+"), Progreso, Perfil**. Logo: dos barras verdes inclinadas "//" + texto "EVO".

**Ajuste de diseño:** Los mockups de Figma son la referencia visual. Si algo se ve distinto de este documento, sigue los mockups.

## 4. Pantallas (seguir los mockups)

Usa los textos de los mockups tal cual. Rutas sugeridas entre paréntesis.

1. **Bienvenida (`/`)**: logo EVO, "EVO / FITNESS & HÁBITOS", título "EVOLUCIONA A TU RITMO", subtítulo "Registra tu entrenamiento, sigue tu progreso y construye hábitos que duren.", tarjeta "CONSTANCIA SIN PRESIÓN · CADA PASO CUENTA." con lista (Racha flexible, Progreso visible, Plan de regreso), botones **EMPEZAR** y **YA TENGO CUENTA**.
2. **Onboarding (3 pasos, `/onboarding`)**:
   - Paso 1 "EMPIEZA POR TI": objetivo (Ganar fuerza / Sentirme más saludable / Crear constancia) y nivel (Principiante / Intermedio / Avanzado).
   - Paso 2 "DEFINE TU META": stepper de sesiones por semana (−/+ con número grande, ej. 03), días que te quedan mejor (L M X J V S D), tarjeta "CONSTANCIA FLEXIBLE: tendrás 1 día de gracia cada semana".
   - Paso 3 "DALE UN LUGAR": "¿cuándo vas a entrenar?" (días + hora), "MI COMPROMISO: Si es lunes a las 6 pm, entonces voy al gym." (generado automáticamente con los datos), "¿QUIÉN QUIERES SER?" (Una persona constante / Fuerza en progreso). Botón **COMENZAR EN EVO**.
   - Registro/Login con correo y contraseña (pantalla simple con el mismo estilo).
3. **Inicio (`/inicio`)**: saludo según la hora ("BUENAS TARDES, ALEX / SIGUE SUMANDO"), tarjeta de racha (SEMANAS grandes, meta actual "2 de 3 sesiones", barra, "1 día de gracia disponible"), tarjeta de identidad ("CONSTANTE", "4 sesiones para tu próximo título", barra), tarjeta de entrenamiento de hoy (Torso A, 6 ejercicios, 18 series, botón EMPEZAR/ENTRENAR y enlace "o sesión mínima de 10 min"), tarjeta del compañero ("ANA YA ENTRENÓ HOY ✓ · Mándale un mensaje de ánimo"), tarjeta "¿POCO TIEMPO? Una sesión corta también cuenta." Muestra un **banner discreto de riesgo medio** ("¿DÍA COMPLICADO? Prueba una sesión de 10 min. Volver es avanzar.") cuando corresponda. La tarjeta "Nutrición hoy" del primer mockup es **opcional/baja prioridad**: impleméntala solo al final, con datos de ejemplo.
4. **Rutinas (`/rutinas`)**: "TUS RUTINAS", buscador, chips de filtro (Músculo, Equipo), "MIS RUTINAS" (Torso A, Pierna B con nº de ejercicios y series), lista "EJERCICIOS" (nombre, músculo · equipo, botón +), "+ CREAR EJERCICIO" (ejercicio personalizado con campos libres).
5. **Sesión activa (`/entrenar`)**: título de la rutina, cronómetro (ej. "42:18 MIN · EJERCICIO 3 DE 6"), barra de avance, **indicador "Modo sin conexión · Guardado local"** cuando no hay red, tarjeta por ejercicio con tabla `SERIE | KG | REPS | RPE | TIPO` (Normal/Dropset) y casillas de completado, "✓ 3 de 3 series completadas", temporizador de descanso (01:30, Pausar), "NOTAS DE SESIÓN", interruptor **"SESIÓN MÍNIMA (reducir a lo esencial, 10 min)"**, "+ AGREGAR EJERCICIO", botón **FINALIZAR ENTRENAMIENTO**.
6. **Sesión completada (`/resumen/:id`)**: "¡LO HICISTE!", tarjetas con minutos, kg de volumen y % de series; "¡NUEVOS RÉCORDS!" (estrella); "RACHA ACTUALIZADA (05 SEMANAS · Nuevo hito: 2 de 6 sesiones)"; "YA ERES ALGUIEN QUE ENTRENA 3 VECES POR SEMANA."; botón VOLVER AL INICIO.
7. **Progreso (`/progreso`)**: selector "Últimas 4 semanas"; "VOLUMEN SEMANAL" (barras + variación %); gráfica de línea del ejercicio ("Press inclinado · Mejor serie 60 → 75 kg"); "RÉCORDS PERSONALES"; "BALANCE MUSCULAR" (figura de cuerpo con grupos coloreados por volumen); "PESO" (82.4 kg, variación del mes).
8. **Compañero (`/companero`)**: tarjeta de Ana Martínez ("Tu compañera de constancia · Entrenó hoy · Torso B"), "META COMPARTIDA" (progreso de ambos, 2/3 y 3/3), "UN MENSAJE SUMA" (mensajes predefinidos: "¡Buen entrenamiento!", "¡Bien hecho!", "Vamos a nuestro ritmo"), "ACTIVIDAD COMPARTIDA", botón BUSCAR O CAMBIAR COMPAÑERO.
9. **Regreso / Plan de rescate (`/regreso`)**: "A TU RITMO", tarjeta "ESTA SEMANA FUE PESADA… ¿Hacemos algo corto? Retomar con calma también es avanzar.", "VUELTA SUAVE · 65 % DE TU CARGA HABITUAL" (ejercicios con carga y series reducidas, sesión estimada 10 minutos), "TU RACHA ESTÁ EN PAUSA · No pierdes tus semanas de constancia.", "UN PEQUEÑO PASO ES SUFICIENTE", botones **SESIÓN DE 10 MIN** y **AJUSTAR MI PLAN**. Se muestra cuando el nivel de riesgo es alto o crítico.
10. **Perfil (`/perfil`)**: datos del usuario, títulos obtenidos, racha actual y máxima, ajustes (notificaciones, consentimiento para avisar al compañero), "¿Por qué me sugirieron una sesión corta?" (muestra los factores del riesgo), **plan premium simulado** con botón de compra (ver §7, no hay pago real), historial de análisis de técnica y el interruptor **"Mostrar origen de datos"** (ver §8).
11. **Análisis de técnica (`/tecnica`, `/tecnica/:id`)**: modo independiente. Catálogo de ejercicios no personalizados; cada ficha muestra animación de esqueleto por patrón, botón **VER CÓMO SE HACE** y **ANALIZAR MI TÉCNICA**. El usuario elige duración fija (30/60/90/120 s) y vista (lateral/frontal); MediaPipe Pose Landmarker observa la ejecución sin correcciones en vivo y al terminar muestra una lista de mensajes preventivos. No se graba ni sube video. El resultado se guarda en `analisis_tecnica` y aparece en Perfil/Progreso. Requiere HTTPS en celular.

## 5. Modelo de datos

### TiDB Cloud (SQL) — base `evo`
Datos estructurados, relacionales y analíticos. Tablas: `usuarios` (id, email único, hash, nombre, objetivo, nivel, meta_semanal, dias_entreno, hora_planificada, identidad, creado_en), `suscripciones` (usuario_id, plan, monto, estado), `ejercicios` (catálogo: nombre, grupo_muscular, equipo, categoría), `rutinas`, `rutina_ejercicios` (series objetivo, reps, orden), `parejas_responsabilidad`, `rachas` (semanas_cumplidas, racha_actual, racha_maxima, gracia_usada_semana, en_pausa, semana_iso), `titulos` y `hitos` (catálogo y progreso del usuario), `resumen_sesion` (usuario_id, **log_id CHAR(36) UNIQUE**, fecha_inicio, duracion_min, series_planificadas, series_completadas, volumen_total, prs, modo), `riesgo_abandono` (usuario_id, fecha, puntaje, nivel, factores JSON; PK usuario_id+fecha), `intervenciones` (tipo, fecha, usuario_regreso), `consentimientos`. Índice `(usuario_id, fecha_inicio)` en `resumen_sesion`. Intenta activar réplica TiFlash en `resumen_sesion` (`ALTER TABLE ... SET TIFLASH REPLICA 1`) y que sea opcional si falla.

### MongoDB — base `evo`
Datos flexibles y de alto volumen. Colecciones: `workout_logs` (documento por sesión: `log_id` UUID único, `usuario_id`, `rutina_id`, `inicio`, `duracion_min`, `modo` ("completo"|"sesion_minima"), `ejercicios[]` con `ejercicio_id`, `nombre`, `series[]` {tipo, reps, peso_kg, rpe}, `notas`, `sincronizado_desde`), `ejercicios_personalizados`, `feed_actividad`, `mensajes_companeros`, `eventos_comportamiento`, `metricas_corporales` (peso, medidas), `analisis_tecnica` (`analisis_id` UUID único, `usuario_id`, `ejercicio_id`, `patron`, `vista`, `fecha`, `duracion_seg`, `repeticiones`, `visibilidad_pct`, `confiabilidad`, `fallas[]`, `mensajes[]`, `modelo_version`, `sincronizado_desde`).

**Referencias entre bases:** los documentos guardan `usuario_id` y `ejercicio_id` de TiDB. No hay integridad referencial entre sistemas: **valida en el backend** antes de escribir.

### Mapeo pantalla → base de datos
| Pantalla | TiDB | MongoDB |
|---|---|---|
| Onboarding | usuarios, identidad | — |
| Inicio | rachas, titulos, hitos, rutinas, parejas_responsabilidad, riesgo_abandono | feed_actividad |
| Rutinas | ejercicios, rutinas, rutina_ejercicios | ejercicios_personalizados |
| Sesión activa | rutina_ejercicios, ejercicios (lectura) | workout_logs (escritura) |
| Sesión completada | resumen_sesion, rachas, hitos | workout_logs |
| Progreso | resumen_sesion (volumen, PRs, balance muscular) | workout_logs (evolución por ejercicio), metricas_corporales |
| Compañero | parejas_responsabilidad, rachas | mensajes_companeros, feed_actividad |
| Regreso | riesgo_abandono, intervenciones, rachas | eventos_comportamiento |
| Perfil | usuarios, titulos, rachas, suscripciones, consentimientos | — |
| Análisis de técnica | ejercicios (validación) | analisis_tecnica |

## 6. Lógica de negocio

- **Guardar una sesión (`POST /api/sesiones`):** el cliente genera un `log_id` (UUID) antes de enviar. El backend (1) valida usuario y ejercicios en TiDB, (2) calcula el resumen (duración, volumen = Σ peso×reps, % de series completadas, PRs comparando contra el historial usando 1RM estimado de Epley: `peso × (1 + reps/30)`), (3) escribe `resumen_sesion` en TiDB de forma **idempotente** por `log_id`, (4) intenta escribir el log en MongoDB, (5) actualiza racha, hitos y feed. Si MongoDB falla, el resumen en TiDB se guarda igual y la respuesta indica `degradado: true, log_guardado: false`; el cliente **reintenta** después. (La arquitectura del documento usa Change Streams; para la demo basta con esta doble escritura idempotente, déjalo documentado en el README como decisión.)
- **Racha flexible:** semana ISO (lunes a domingo). Una semana cuenta como cumplida si `sesiones >= meta_semanal`. Si `sesiones == meta_semanal − 1` y la gracia de esa semana no se ha usado, se consume la gracia y la semana cuenta igual. Si la semana no se cumple, la racha se reinicia **solo si no está en pausa**. En estado **pausa** (plan de rescate), la racha se congela sin perderse.
- **Identidad y títulos:** títulos por semanas cumplidas (Iniciado 1, **Constante 4**, Disciplinado 8, Imparable 12, EVO 24). Los hitos intermedios son "N sesiones para tu próximo título". El mensaje de identidad usa la identidad elegida y la meta semanal.
- **Compañero:** un usuario tiene como máximo una pareja activa; el sistema sugiere parejas con meta semanal y nivel similares. La meta compartida muestra el progreso de ambos. Los mensajes predefinidos se guardan en `mensajes_companeros`. El aviso "tu compañero ya entrenó" solo se muestra si el compañero dio consentimiento.
- **Progreso visible:** volumen semanal últimas 4 semanas y variación %, mejor serie por ejercicio, PRs, balance muscular (volumen por grupo muscular en 4 semanas), peso corporal.

### Detección de abandono (IMPLEMENTAR COMPLETA)
Porta a JavaScript (`server/services/abandono.js`) la lógica del archivo adjunto `deteccion_abandono.py`. Puntaje de riesgo 0–100 = suma de (peso × riesgo normalizado 0–1):

| Indicador | Peso | Riesgo (0–1) |
|---|---|---|
| Recencia | 30 | `clamp((días_sin_entrenar − 7/meta_semanal) / 6)` |
| Frecuencia | 25 | `clamp(1 − sesiones_14d / (meta_semanal × 2))` |
| Duración | 15 | caída de la duración media (14 d) frente al periodo previo (14–42 d); 50 % de caída = 1 |
| Completitud | 15 | `clamp((0.9 − series_hechas/series_plan) / 0.4)` |
| Horario | 10 | desviación media de la hora de inicio respecto a la hora planificada; 4 h = 1 |
| Social | 5 | 1 si el compañero está inactivo, si no 0 |

**Niveles:** `bajo` < 30; `medio` 30–59; `alto` 60–79; `critico` ≥ 80 **o** ≥ 14 días sin entrenar; `sin_datos` si hay menos de 2 sesiones. Devuelve también los 3 factores que más aportan (para explicar la alerta al usuario).

**Intervención por nivel:** bajo = ninguna; medio = banner "¿Día complicado?" + sesión mínima; alto = pantalla `/regreso` con rutina reducida y aviso al compañero (con consentimiento); crítico = plan de rescate: **Vuelta suave** (≈65 % de la carga habitual y 2 series por ejercicio), racha en pausa sin penalizar. Guarda cada intervención en `intervenciones` y registra si el usuario volvió a entrenar.
- Ejecuta el cálculo **diario** (job con `node-cron`) y **bajo demanda** (`POST /api/riesgo/recalcular`). Guarda el resultado en `riesgo_abandono`.
- **Panel de demo (oculto en Perfil, activable con 5 toques al logo):** permite cambiar al usuario de demo entre tres perfiles —*Constante*, *Enfriándose* y *Ausente*— y recalcular el riesgo al instante, para mostrar los cuatro niveles en vivo. Los resultados esperados con los datos sintéticos del script son: Constante → 0 (bajo), Enfriándose → ~64 (alto), Ausente → crítico por regla de 14+ días.

## 7. Tolerancia a fallos, respaldos y offline (ver el docx, sección d)

Implementa **exactamente** el diseño del documento:
- Conexiones **independientes** a TiDB (pool `mysql2`, `connectTimeout: 4000`) y MongoDB (`mongoose`, `bufferCommands: false`, `serverSelectionTimeoutMS: 3000`, reintento automático cada 10 s), con la función `withTimeout`.
- **Login y compras dependen solo de TiDB.** Todo acceso a MongoDB es opcional y su error se captura sin romper la respuesta; las respuestas incluyen `degradado: !mongoUp`.
- `POST /api/compras` con **transacción** en TiDB (`INSERT` en `suscripciones`; si falla, `rollback` y HTTP 503 con código `TRANSACCION_NO_COMPLETADA` y el mensaje "La transacción no se completó y no se realizó ningún cobro. Intenta más tarde."). Es un plan premium **simulado**, sin pasarela de pago.
- `GET /health` devuelve `{ tidb: boolean, mongodb: boolean }`.
- **Matriz de comportamiento:** con MongoDB caído, el login y la compra funcionan; el historial se muestra como "no disponible temporalmente" y los entrenamientos nuevos quedan guardados en el dispositivo. Con TiDB caído, la app muestra un aviso claro ("Servicio temporalmente no disponible") **sin cerrarse ni quedar en blanco**.
- El cliente muestra un **banner de modo degradado** cuando `degradado` es `true` o `/health` indica una caída, y un componente `mostrarAviso(mensaje, tipo)` (toast) para éxito/error.
- **Offline-first:** las sesiones se guardan primero en IndexedDB con estado `pendiente` y un `log_id` UUID, y se sincronizan al volver la red y cuando MongoDB vuelve; usa Background Sync si está disponible y un reintento al evento `online` como alternativa. La sincronización es idempotente.
- **Respaldos:** scripts `npm run backup:tidb` (Dumpling) y `npm run backup:mongo` (mongodump) con la política del documento (semanal, últimas 4 copias, credenciales solo por variables de entorno); además, `GET /api/respaldo` descarga el JSON del usuario autenticado desde TiDB + MongoDB, con respaldo parcial si MongoDB cae.

## 8. Modo "Mostrar origen de datos" (para la entrega académica)

Un interruptor en Perfil (y el parámetro `?origen=1` en la URL) que superpone **chips pequeños** sobre cada bloque de datos de cada pantalla, indicando de dónde proviene: **chip naranja `TiDB · nombre_tabla`** y **chip verde `MongoDB · nombre_coleccion`**, como en los mockups de Figma. Debe usar el mapeo de la tabla de §5. Está **desactivado por defecto** y es solo para documentar y defender el proyecto. Los chips usan texto negro, fuente 9–10 px.

## 9. Requisitos de la PWA

- `manifest.webmanifest`: nombre "EVO", `short_name` "EVO", `display: standalone`, `orientation: portrait`, `background_color` y `theme_color` `#000000`, íconos 192/512 y *maskable* (genera un ícono sencillo con las barras verdes "//" sobre negro).
- Service worker (Workbox): precache del *app shell*, fuentes, íconos, modelo MediaPipe y WASM; estrategia *network-first con fallback a caché* para la API de lectura, y la cola de sincronización para escrituras.
- Instalable en celular, funcionando sin conexión para abrir la app, ver las rutinas de hoy y registrar una sesión completa. Pantalla de aviso de nueva versión disponible. `meta theme-color`, `viewport-fit=cover` y respetar *safe areas*.
- Lighthouse: objetivo PWA instalable y rendimiento aceptable en móvil.

## 10. Datos de demostración (seed)

Script `npm run seed` que cree: el usuario **Alex** (alex@evo.app / `Demo1234!`) con meta de 3 sesiones y hora 18:00; la compañera **Ana Martínez**; **10 ejercicios** en español elegidos por ser los más fáciles de detectar con MediaPipe (hombro, brazo y pierna con equipo: mancuernas, barra, polea, máquina); rutinas **Torso A** (6 ejercicios, 18 series) y **Pierna B** (4 ejercicios); **6 semanas de historial realista** (con progresión de cargas y algún PR) en `resumen_sesion` y `workout_logs`, de forma que la racha muestre 4 semanas y las gráficas se vean bien; mensajes y feed de ejemplo; y los 3 perfiles sintéticos de abandono para la demo.

## 11. Estructura y entregables

```
evo/
  client/   (React + Vite + PWA)  src/{pages,components,hooks,lib,styles}
  server/   (Express)  src/{routes,services,db,jobs,middleware}  scripts/{seed,backup}
  docker-compose.yml
  .env.example   # TIDB_HOST, TIDB_USER, TIDB_PASSWORD, TIDB_DB, MONGO_URI, JWT_SECRET, PORT
  README.md
```

API mínima: `POST /api/auth/registro`, `POST /api/auth/login` (también `/login` según el docx), `GET/PUT /api/perfil`, `GET /api/ejercicios`, `GET/POST /api/rutinas`, `POST /api/ejercicios-personalizados`, `POST /api/sesiones`, `GET /api/sesiones/:id/resumen`, `GET /api/inicio`, `GET /api/progreso`, `GET/POST /api/companero` (+ mensajes), `GET /api/riesgo`, `POST /api/riesgo/recalcular`, `POST /api/compras`, `GET /api/respaldo`, `GET/POST /api/demo/fallas`, `GET /health`. Contraseñas con bcrypt, JWT de 2 h, CORS configurado y validación de entradas. Nunca subas credenciales al repositorio.

## 12. Forma de trabajo y criterios de aceptación

Trabaja en **fases** y haz una pausa al final de cada una para que yo la pruebe:
1. Andamiaje, tokens de diseño, componentes base (botones, tarjetas, chips, barras, navegación inferior), PWA instalable.
2. Backend + conexión a ambas bases, esquemas, seed, `/health`, login y registro.
3. Bienvenida, onboarding, Inicio, Rutinas.
4. Sesión activa, guardado offline-first, resumen, racha, hitos e identidad.
5. Progreso y Compañero.
6. Detección de abandono, Regreso (Vuelta suave), panel de demo.
7. Tolerancia a fallos (compra, banner de degradado, pruebas A y B del docx), modo "origen de datos", respaldos y README.
8. Análisis de técnica con MediaPipe, modo independiente, resultados diferidos, guardado offline-first e historial.

**La demo está lista cuando:** (a) la app se instala como PWA y abre sin conexión; (b) puedo registrar una sesión sin red y se sincroniza al volver; (c) al terminar una sesión se actualizan el resumen, la racha y los hitos; (d) el panel de demo muestra los 4 niveles de riesgo y se activa la pantalla de Vuelta suave; (e) al apagar MongoDB el login y la compra siguen funcionando y `/health` marca `mongodb: false`; (f) al apagar TiDB aparece el aviso de transacción no completada sin romper la app; (g) con "Mostrar origen de datos" cada pantalla enseña qué viene de TiDB y qué de MongoDB; (h) el aspecto coincide con los mockups y la paleta.

Si algo es ambiguo, **pregúntame antes de decidir**. Si tienes que simplificar algo por tiempo, dime qué y por qué.

---

## Estado de ejecución por etapas

Plan acordado con el usuario: trabajar en etapas y **pausar al final de cada una** para que la pruebe. La pantalla `/tolerancia` se elimina del cliente; la tolerancia se conserva en backend, pruebas y documentación.

- [x] **Etapa 0 · Preparación:** levantar MySQL, `npm run seed`, verificar `/health` con TiDB y MongoDB. *(completada: `/health` = tidb true, mongodb true; seed OK)*
- [x] **Etapa 1 · App shell completo:** rutas completas, login/registro, navegación, diseño, PWA y build. Eliminar `/tolerancia` del cliente. *(completada: rutas y login verificados con UI real; `/tolerancia` eliminada del cliente; build OK)*
- [x] **Etapa 2 · Backend y bases:** esquema TiDB, modelos Mongo, seed, `/health`, auth, timeouts y reconexión. *(completada: 14 tablas y 6 colecciones con nombres del diseño; seed idempotente; login/registro/JWT 2 h verificados; Mongo caído no afecta login; TiDB caído responde 503 y ambos se recuperan solos)*
- [x] **Etapa 3 · Bienvenida/Onboarding/Inicio/Rutinas.** *(completada: marca/textos de bienvenida alineados; onboarding ordena días L–D, muestra resumen de agenda en el paso 3 y aplica el borrador tanto en registro como en login; Inicio reordenado con “NUTRICIÓN HOY” como bloque secundario, riesgo alto visible en Luis y etiqueta central del nav en verde; Rutinas filtra rutinas y ejercicios, tolera carga parcial y actualiza caché al crear ejercicio; `npm run build` OK; verificado en UI real a 390×844 y en escritorio con app centrada de 430 px)*
  - **Decisión del usuario:** mantener la tarjeta “NUTRICIÓN HOY” como bloque secundario con datos de ejemplo, colocada después de identidad y entrenamiento.
  - Datos temporales de las pruebas eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.
- [x] **Etapa 4 · Sesión activa/offline-first/resumen/racha/hitos.** *(completada: sesión activa con tabla `SERIE | KG | REPS | RPE | TIPO`, completado por serie, descanso, notas, sesión mínima e indicador “Modo sin conexión · Guardado local”; guardado primero en IndexedDB con `log_id` UUID, reintento idempotente y Background Sync cuando está disponible; `POST /api/sesiones` valida ejercicios, calcula PRs con Epley, escribe resumen en TiDB por `log_id` único, intenta Mongo y reintenta el log si falló; resumen `¡LO HICISTE!` con racha, hitos, PRs e identidad; `npm run build` OK)*
  - Verificado con API real: POST → `201` con PRs y racha; POST repetido con el mismo `log_id` → `idempotente: true`; `GET /api/sesiones/:id/resumen` devuelve records e identidad; Mongo caído → `degradado: true, log_guardado: false` y reintento tras reconectar → `log_guardado: true`.
  - Verificado en UI real a 390×844: sesión online y sesión sin servidor guardada en IndexedDB, sincronizada al volver con `sincronizado_desde: 'offline'` y banner de pendiente retirado.
  - Datos temporales eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.
- [x] **Etapa 5 · Progreso y Compañero.** *(completada: Progreso muestra volumen de 4 semanas, variación, evolución de Press inclinado, PRs, balance muscular y peso desde las fuentes previstas; Compañero muestra meta compartida, mensajes y actividad; `entreno_hoy` calcula sesiones del día; el cambio de compañero desactiva las parejas activas de ambos usuarios; las sugerencias priorizan meta y nivel; `npm run build` OK)*
  - Verificado con API real: Alex → 4 semanas de volumen, 8 puntos de evolución, 4 PRs, 5 grupos musculares y peso 82.4 kg; Ana → `entreno_hoy: true` tras seed, 3/3 en su meta, 2 mensajes y 6 eventos de actividad.
  - Verificado cambio de pareja: al elegir a Sofía, se desactivaron sus parejas anteriores y quedó solo el par recíproco Alex↔Sofía; datos restaurados con `npm run seed`.
  - Verificado Mongo caído: `/health` = `mongodb: false`; Progreso conserva volumen TiDB con `degradado: true` e `historial_disponible: false`; Compañero conserva pareja/meta con mensajes y actividad vacíos, sin romper la app; Mongo restaurado → `/health` = `mongodb: true`.
  - Datos temporales eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.
- [x] **Etapa 6 · Detección de abandono/Regreso/panel demo.** *(completada: seis indicadores portados, niveles `bajo/medio/alto/critico/sin_datos`, factores explicables, cron diario y recálculo bajo demanda; `/regreso` con Vuelta suave al 65 % y 2 series por ejercicio; panel demo oculto en Perfil con cuatro escenarios; `npm run build` OK)*
  - **Decisión aplicada:** `sin_datos` tiene prioridad sobre `critico` cuando hay menos de 2 sesiones, aunque no haya entrenado en 14+ días.
  - **Decisión aplicada:** se añadió un cuarto perfil demo (`marta@evo.app`) para poder mostrar riesgo medio sin quitar los tres perfiles solicitados.
  - Verificado con seed/API: Alex bajo (5), Marta medio (48), Luis alto (63), Sofía crítico (65); `/api/demo/perfiles` y `/api/demo/perfil` devuelven los cuatro niveles al instante.
  - Verificado Vuelta suave: plan de Sofía aplica 65 % (60→39, 50→32.5, 70→45.5, 55→36 kg) y 2 series; `Regreso.jsx` navega con `regreso=1` y `Entrenar.jsx` construye la sesión desde el plan con `peso_sugerido`, con caché local como respaldo.
  - Verificado racha flexible: con meta 4 y 3 sesiones en la semana anterior se consume la gracia (`gracia_usada_semana = 2026-W47`); con meta 1 y 0 sesiones la semana no cuenta; usuario nuevo → `sin_datos` con racha 0.
  - Verificado intervenciones: al aceptar regreso desde Luis queda registrado `tipo: pantalla_regreso` y `nivel: alto`, no `critico`.
  - Datos temporales eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.
- [x] **Etapa 7 · Tolerancia a fallos/origen de datos/respaldos/README final.** *(completada: banner central en `AppLayout` para todas las rutas; eventos `evo:degradado`/`evo:sin-conexion` alineados con `UiContext`; `/health` cada 30 s; reintento de TiDB al arrancar; auth/compras/errores con `degradado: !mongoUp`; chips `Origen` completos en Inicio, Rutinas, Entrenar, Resumen, Progreso, Compañero, Regreso y Perfil; backup TiDB probado con `mysqldump --no-tablespaces`; README final actualizado; `npm run build` OK)*
  - Verificado prueba A: con `docker stop evo-mongo`, `/health` = `mongodb:false`, login → `degradado:true`, compra → `degradado:true` y HTTP 201; Mongo restaurado → `/health` = `mongodb:true`.
  - Verificado prueba B: con `docker stop evo-mysql`, `/health` = `tidb:false`, login → `SERVICIO_NO_DISPONIBLE`, compra → 503 `TRANSACCION_NO_COMPLETADA` con “no se realizó ningún cobro”; TiDB restaurado → `/health` = `tidb:true`.
  - Verificado PWA: `dist/manifest.webmanifest` con 192/512 + maskable, `standalone`, `portrait`, tema negro; `dist/sw.js` con precache, `evo-api` NetworkFirst y `evo-sesiones-post` Background Sync; `PwaUpdate` avisa de nueva versión.
  - Verificado respaldos: `npm run backup:tidb` local generó SQL válido con retención de 4 copias; `backup:mongo` queda documentado y requiere `mongodump` (no instalado en este entorno).
  - Datos temporales eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.
- [x] **Ajuste posterior · Entrenar con selector y creación de rutina.** *(completada: `/entrenar` sin parámetros muestra rutinas predeterminadas y creadas por el usuario con opción CREAR RUTINA; `?rutina=<id>` y `?regreso=1` siguen iniciando directo; sesión activa sin barra inferior; SALIR con confirmación descarta; TERMINAR RUTINA guarda solo la sesión; `npm run build` OK)*
  - **Decisiones del usuario:** SALIR descarta con aviso de que se perderá la sesión; ocultar la navegación inferior completa; crear rutinas desde Entrenar; finalizar no modifica la rutina, solo guarda pesos/reps en la sesión.
  - Verificado con API real: `GET /api/rutinas` devuelve `predeterminada: true` para Torso A/Pierna B; `POST /api/rutinas` crea una rutina con `predeterminada:false`, ejercicios y series correctos; datos temporales eliminados con `npm run seed`.
  - Verificado build: `npm run build` OK; `/health` = `tidb: true, mongodb: true`.

- [x] **Etapa 8 · Análisis de técnica con MediaPipe.** *(completada: `/tecnica` con catálogo no personalizado, ficha por patrón con animación SVG, botones VER/ANALIZAR, duraciones 30/60/90/120 s, vista lateral/frontal, sesión con cámara y landmarks en vivo sin correcciones, resultado diferido con mensajes preventivos, guardado idempotente en `analisis_tecnica`, cola offline en IndexedDB e historial en Perfil/Progreso; modelo y WASM locales precacheados por Workbox; `npm run build` OK)*
  - **Decisiones del usuario:** análisis inteligencia artificial de forma diferida, sin correcciones en vivo; cubre todos los ejercicios salvo personalizados; el usuario elige duración; modo independiente; cada ejercicio tiene “VER CÓMO SE HACE” y “ANALIZAR MI TÉCNICA”; se muestra y guarda el resultado; animación de esqueleto por patrón; análisis general aceptado para máquinas.
  - Implementación: `@mediapipe/tasks-vision`, `pose_landmarker_lite.task`, WASM copiado a `client/public/mediapipe/wasm`, `client/lib/pose.js` con detección de repeticiones/checks y `client/lib/tecnica.js` con patrones y mensajes.
  - Verificado con API real: login → catálogo 30 ejercicios/0 personalizados; `POST /api/tecnica` → 201 guardado en Mongo; repetir el mismo `analisis_id` → `idempotente: true`; `GET /api/tecnica` → historial disponible; ejercicio personalizado → 400 `EJERCICIO_NO_ANALIZABLE`.
  - Verificado build/PWA: `npm run build` OK; `dist/sw.js` precachea `models/pose_landmarker_lite.task` y `mediapipe/wasm/*` (precache total ~36 MB).
  - Datos temporales eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.

- [x] **Ajuste posterior · cámara de análisis de técnica.** *(completada: preflight distingue contexto inseguro, permisos denegados, cámara ocupada/ausente y `SecurityError`; `npm run dev:https` expone el cliente por HTTPS con certificado autofirmado y `host: true`; servidor HTTPS respondió 200)*
- [x] **Ajuste posterior · estabilidad del landmarker.** *(completada: eliminado el error “El analizador dejó de responder”. Causa real: el `<video>` sólo existe en `fase === 'sesion'` y el código antiguo intentaba asignar `srcObject` antes de montarlo, por lo que MediaPipe recibía un video sin `videoWidth/videoHeight` y el grafo fallaba con `ROI width and height must be > 0`.)*
  - El stream ahora se adjunta en un efecto posterior al montaje; se espera `readyState >= 2` y dimensiones > 0 antes de iniciar; `detectForVideo` usa marcas de tiempo monótonas y se limita a ~20 fps.
  - El modelo usa delegate CPU sin fallback GPU; los cuadros sin imagen válida se omiten y, tras 15 fallos consecutivos, la sesión se finaliza con confiabilidad baja y mensajes preventivos en vez de devolver al usuario al catálogo con un error.
  - Verificado con Chromium + cámara falsa: sesión activa con cuenta regresiva, sin errores de ROI, `TERMINAR AHORA` guarda el resultado en `analisis_tecnica` y el historial muestra confiabilidad baja por falta de persona en cuadro; build OK.
  - Datos temporales eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.

- [x] **Ajuste posterior · analizador por familia biomecánica.** *(completada: se corrigió la causa real de “0 reps válidas” y del conteo erróneo en varios ejercicios: la repetición se cerraba al llegar al pico y el scoring usaba una curva incompleta; además, el conteo y las notas estaban especializados sólo para `abduccion`).*
  - `client/src/lib/criterios.js` define 19 patrones con familia, dirección, recorrido esperado, duración, tecnicismo y límite de confiabilidad. Referencias aplicadas: `θ` interno 180° extendido/90° flexionado, `φ` de elevación/abducción, normalización por distancias corporales, lateral para codo/rodilla/bisagra y frontal para abducción/desviación; máquinas y vistas parciales se marcan como `limitado`.
  - `client/src/lib/pose.js` ahora selecciona y fija el lado con histerésis, descarta saltos >55°, suaviza el ángulo, calibra rango con percentiles 5–95, invierte la señal en patrones de flexión, usa umbrales relativos con histerésis y confirmación de 2 cuadros, y relaja umbrales a los 7 s y 14 s si no aparece ningún ciclo.
  - La repetición sigue siendo un ciclo completo cerrado→pico→cerrado. El scoring pondera 25 % amplitud, 20 % continuidad, 10 % pico único, 20 % estabilidad, 20 % técnica y 5 % ritmo; validez exige ≥65 puntos y mínimos por familia. Todas las medidas se normalizan por escala corporal.
  - Nuevos mensajes preventivos por familia: `DOBLE_PICO`, `RODILLA_ADENTRO`, `ARCO_LUMBAR`, `BLOQUEO_SECO`, `TALON_NO_SUBE`, `RECORRIDO_FUERA_DE_LINEA`, `ANALISIS_LIMITADO` y `MOVIMIENTO_NO_RECONOCIDO` genérico.
  - El resultado muestra **VÁLIDAS / DETECTADAS** y **REPETICIÓN A REPETICIÓN** con todas las repeticiones, duración, puntaje, estado `BIEN`/`A MEJORAR` y sus tips; el backend guarda `repeticiones_detectadas`, `limitado` y `repeticiones_detalle` con `codigos` y `duracion_seg`.
  - Verificado con landmarks sintéticos multi-patrón: curl 10/10 válidas (98 %), press 10/10 (99 %), sentadilla 9/10 (96 %, la última queda cortada por el fin de la ventana de 30 s), abducción 10/10 (93 %) y movimientos aleatorios 0/1 válidas (48 %, confianza baja con tips).
  - Verificado API: `POST /api/tecnica` y `GET /api/tecnica` conservan `repeticiones_detectadas`, `limitado` y el detalle por repetición; build OK; datos de prueba eliminados con `npm run seed`; `/health` = `tidb: true, mongodb: true`.
  - Limitación documentada: máquinas, vistas parciales y gestos muy ocluidos son orientativos; el análisis no corrige en vivo y no sustituye a un entrenador.

- [x] **Ajuste posterior · nubes reales, fallos controlados y respaldo por usuario.** *(completada: `NODE_ENV=production` rechaza secretos demo, `CORS_ORIGIN=*`, TiDB local y Mongo local; `.env.example` usa TiDB Cloud/Atlas; panel oculto tras 5 toques al logo con **CAÍDAS CONTROLADAS** para provocar/recuperar fallos reales de conexión; errores 503 diferenciados por base con `base`, `TIDB_NO_DISPONIBLE` / `MONGO_NO_DISPONIBLE`; banner/toast nombran la base; `GET /api/respaldo` descarga JSON filtrado por usuario con parte TiDB y Mongo; botón **RESPALDO DE MIS DATOS · DESCARGAR JSON** en Perfil; Workbox usa NetworkOnly para `/health`, respaldo y fallos; `npm run probar:fallos`; `npm run build` OK)*
  - **Decisiones del usuario:** la app desplegada sólo trabaja con credenciales reales de TiDB Cloud y MongoDB Atlas; los fallos que vea el profesor deben ser reales y controlables desde la app; el respaldo debe ser del usuario actual, no global; las credenciales nunca se piden ni se guardan en el repositorio.
  - Correcciones de alcance: `POST /api/sesiones` y `POST /api/tecnica` son idempotentes por `log_id`/`analisis_id` **y** `usuario_id`; `GET /api/inicio` filtra el feed al usuario y a su compañero sólo con consentimiento; `GET /api/riesgo` ya no escribe al sólo consultar.
  - Verificado con `npm run probar:fallos`: línea base sana; TiDB caído → `/health.tidb=false`, login 503 con `base:tidb`, compra 503 `TRANSACCION_NO_COMPLETADA`; Mongo caído → `/health.mongodb=false`, login y compra 201 con `degradado:true`, `/api/tecnica` y `/api/respaldo` degradados sin romper la app; recuperación de ambas bases y respaldo final con `workout_logs`.
  - Verificado respaldo: con ambas bases activas incluye perfil sin hash, suscripciones, parejas, racha, hitos, resúmenes, riesgo, intervenciones, consentimientos, rutinas y datos Mongo del usuario; con Mongo caído descarga parte TiDB con `historial_disponible:false`.
  - Datos temporales de las compras de prueba eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.

- [x] **Ajuste posterior · Render.** *(completada: `render.yaml` creado con un Web Service en la raíz, `npm ci --include=dev && npm run build`, `npm start`, healthcheck `/health`, `NODE_VERSION=20`, `plan: free` y variables secretas `sync: false`; README documentado con el paso a paso de Blueprint, IP allowlist de TiDB/Atlas, seed previo y aviso de sueño del plan gratuito)*
  - **Decisión del usuario:** desplegará en Render.
  - Antes de publicar: hacer commit/push de todo excepto `.env`; cargar en Render `TIDB_HOST`, `TIDB_USER`, `TIDB_PASSWORD`, `MONGO_URI`, `JWT_SECRET` y `CORS_ORIGIN` con la URL exacta del servicio.

- [x] **Ajuste posterior · premium en técnica y snapshot antes de caídas.** *(completada: premium = última suscripción activa en TiDB; seed deja a Alex premium y a los demás perfiles sin premium; `VER CÓMO SE HACE` y `ANALIZAR MI TÉCNICA` sólo premium; no premium ve `AYUDA` con mapa corporal frente/espalda, dolor/estímulo/tensión e intensidad 0–10 con recomendaciones por reglas locales; `POST /api/demo/fallas` con `accion: 'caer'` guarda snapshot JSON de 13 tablas TiDB y 7 colecciones Mongo en `backups/`, conserva 4 copias y quita hashes; el toast de Perfil nombra el archivo; `npm run build` OK)*
  - **Decisiones del usuario:** suscripción activa determina premium; Alex premium en la demo; la cámara también es premium; no premium usa el mapa corporal con zonas estándar; el respaldo automático se toma antes de la caída controlada y el respaldo por usuario sigue siendo `GET /api/respaldo`.
  - Verificado con API real: login Alex → `premium:true` y suscripción `activa`; login Marta → `premium:false`; compra simulada de Marta → `premium:true` tras el pago; caída Mongo y caída TiDB → response con `respaldo.completo:true`, 13 tablas, 7 colecciones y `usuarios_con_hash=false`; recuperación → `/health` = `tidb:true, mongodb:true`.
  - Datos de prueba eliminados con `npm run seed`; `/health` vuelve a `tidb: true, mongodb: true`.

- [x] **Ajuste posterior · seed automático en Render.** *(completada: `EVO_AUTO_SEED=true` ejecuta `ejecutarSeed({ cerrar: false })` al arrancar antes de `initTiDB`/`connectMongo`; el seed ahora es reutilizable y el `process.exit` queda sólo para ejecución directa; `render.yaml` y `.env.example` documentan la bandera; `npm run build` OK)*
  - **Decisión del usuario:** quiere que los datos demo estén listos cada vez que Render inicie la app, sin ejecutar `npm run seed` a mano en la nube.
  - Advertencia aplicada: el seed es destructivo y reinicia usuarios, sesiones, riesgo, premium y fallos controlados; por eso la bandera por defecto es `false` y sólo `render.yaml` la activa.
  - Verificado en local: arranque con `EVO_AUTO_SEED=true` mostró `Seed completado` antes de `EVO API escuchando`, `/health` = `tidb:true, mongodb:true`, login Alex → `premium:true`; `npm run seed` directo sigue funcionando tras el refactor.

- [x] **Ajuste posterior · banner de base de datos sólo con fallo real.** *(completada: `consultarSalud` ya no marca TiDB y MongoDB como caídos cuando falla el `fetch` de `/health`; usa `/health?ts=...`, ignora respuestas no OK y sólo deriva `servicioCaido`/`mongoCaido` de booleanos explícitos; un error `evo:db-caida` de TiDB ya no activa el estado degradado de MongoDB; al recibir `/health` sano se limpian `degradado` y `baseCaida`; `npm run build` OK)*
  - **Causa corregida:** el banner aparecía al cargar porque una consulta fallida de `/health` ponía `health = { tidb:false, mongodb:false }` y quedaba pegada aunque la API funcionara.
  - Verificado: `/health` de Render responde `{"tidb":true,"mongodb":true,"status":"ok"}`; con datos sanos el banner no debe renderizarse; con caída controlada TiDB/MongoDB el banner sí aparece por los booleanos explícitos del health/API.

- [x] **Ajuste posterior · mapa corporal anatómico.** *(completada: `GuiaCorporal.jsx` reemplaza círculos y líneas por silueta humana y formas musculares en SVG con frente/espalda, simetría por espejo y zonas clicables; `recomendaciones.js` guarda cada músculo como `path` en vez de elipses; `npm run build` OK)*
  - **Decisión del usuario:** quiere que los "muñecos" se vean como musculatura humana real, no como bolitas; se conservan las 12 zonas, sensaciones e intensidad 0–10.

- [x] **Ajuste posterior · seed automático una sola vez.** *(completada: `ejecutarSeed({ soloSiVacio: true })` consulta `COUNT(*) FROM usuarios` y omite `limpiar()` si ya hay datos; el arranque automático usa esa opción; los reinicios de Render ya no borran sesiones, riesgo, premium ni fallos controlados; `npm run seed` directo sigue siendo destructivo; `npm run build` OK)*
  - **Decisión del usuario:** quiere que los datos queden seedeados una vez y que se conserven al recargar/reiniciar la app en Render.
  - Verificado en local: con datos existentes el arranque muestra `[Seed] ya existen datos; se omite el seed automático sin borrar nada.`; con la base vacía ejecuta el seed completo.

- [x] **Ajuste posterior · rediseño Figma (bienvenida, cuenta y onboarding).** *(completada: bienvenida de 3 diapositivas con foto y puntos de paginación; acceso/registro/recuperación sin Google, Apple, Face ID ni envío real de correos; onboarding de 4 pasos con meta derivada de los días elegidos y pantalla de plan; Inicio con métricas, semana de entreno y rutinas recomendadas; Entrenar con selector “¿QUÉ TOCA HOY?”; migración idempotente en `usuarios` + tabla `planes`; seed con planes y perfiles demo con onboarding completo; `npm run build` OK)*
  - **Decisiones del usuario:** no incluir el chip “Coach con IA” ni accesos sociales; conservar el verde oscuro actual; no alterar el contenido de rutinas (solo diseño); fotos locales en `client/public/img/` con los nombres indicados; mantener el nombre del usuario autenticado.
  - **Simplificación:** la semana de entreno se deriva de `dias_entreno` y de las rutinas disponibles (sin tabla `usuario_rutina_dias`).
  - Verificado con API real: registro nuevo → `onboarding_paso: 0`; `PUT /api/perfil` con los datos del onboarding → `onboarding_completo: 1`; `/api/inicio` devuelve `plan`, `semana` y `estadisticas`; datos temporales eliminados con `npm run seed`; `/health` = `tidb: true, mongodb: true`.

**Siguiente acción:** hacer commit/push de este ajuste y aceptar la nueva versión de la PWA en el celular; no hay credenciales en el repositorio.
