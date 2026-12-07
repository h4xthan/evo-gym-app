-- ─── EVO · esquema TiDB ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  hash VARCHAR(100) NOT NULL,
  nombre VARCHAR(120) NOT NULL,
  objetivo VARCHAR(80) DEFAULT 'Crear constancia',
  nivel VARCHAR(40) DEFAULT 'Principiante',
  meta_semanal TINYINT NOT NULL DEFAULT 3,
  dias_entreno VARCHAR(40) DEFAULT 'L,M,X',
  hora_planificada VARCHAR(5) DEFAULT '18:00',
  identidad VARCHAR(80) DEFAULT 'Una persona constante',
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS suscripciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  plan VARCHAR(40) NOT NULL,
  monto DECIMAL(10,2) NOT NULL DEFAULT 0,
  estado VARCHAR(30) NOT NULL DEFAULT 'activa',
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_suscripcion_usuario (usuario_id)
);

CREATE TABLE IF NOT EXISTS ejercicios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  grupo_muscular VARCHAR(40) NOT NULL,
  equipo VARCHAR(40) NOT NULL,
  categoria VARCHAR(40) DEFAULT 'catalogo',
  creado_por INT NULL
);

CREATE TABLE IF NOT EXISTS rutinas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  nombre VARCHAR(120) NOT NULL,
  descripcion VARCHAR(255) DEFAULT '',
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_rutina_usuario (usuario_id)
);

CREATE TABLE IF NOT EXISTS rutina_ejercicios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rutina_id INT NOT NULL,
  ejercicio_id INT NOT NULL,
  series_objetivo TINYINT NOT NULL DEFAULT 3,
  reps_objetivo TINYINT NOT NULL DEFAULT 10,
  peso_inicial DECIMAL(6,2) DEFAULT 0,
  orden INT NOT NULL DEFAULT 0,
  KEY idx_re_rutina (rutina_id)
);

CREATE TABLE IF NOT EXISTS parejas_responsabilidad (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  companero_id INT NOT NULL,
  activa TINYINT NOT NULL DEFAULT 1,
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pareja (usuario_id, companero_id)
);

CREATE TABLE IF NOT EXISTS rachas (
  usuario_id INT PRIMARY KEY,
  semanas_cumplidas INT NOT NULL DEFAULT 0,
  racha_actual INT NOT NULL DEFAULT 0,
  racha_maxima INT NOT NULL DEFAULT 0,
  gracia_usada_semana VARCHAR(10) NULL,
  en_pausa TINYINT NOT NULL DEFAULT 0,
  semana_iso VARCHAR(10) NULL
);

CREATE TABLE IF NOT EXISTS titulos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(40) NOT NULL UNIQUE,
  semanas_requeridas INT NOT NULL
);

CREATE TABLE IF NOT EXISTS hitos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  titulo_id INT NOT NULL,
  sesiones_semana INT DEFAULT 0,
  fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hito (usuario_id, titulo_id)
);

CREATE TABLE IF NOT EXISTS resumen_sesion (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  log_id CHAR(36) NOT NULL UNIQUE,
  rutina_id INT NULL,
  rutina_nombre VARCHAR(120) DEFAULT '',
  fecha_inicio DATETIME NOT NULL,
  duracion_min INT NOT NULL DEFAULT 0,
  series_planificadas INT NOT NULL DEFAULT 0,
  series_completadas INT NOT NULL DEFAULT 0,
  volumen_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  prs INT NOT NULL DEFAULT 0,
  modo VARCHAR(20) NOT NULL DEFAULT 'completo',
  creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_usuario_fecha (usuario_id, fecha_inicio)
);

CREATE TABLE IF NOT EXISTS riesgo_abandono (
  usuario_id INT NOT NULL,
  fecha DATE NOT NULL,
  puntaje INT NOT NULL DEFAULT 0,
  nivel VARCHAR(20) NOT NULL DEFAULT 'sin_datos',
  factores JSON NULL,
  PRIMARY KEY (usuario_id, fecha)
);

CREATE TABLE IF NOT EXISTS intervenciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  tipo VARCHAR(40) NOT NULL,
  nivel VARCHAR(20) NOT NULL,
  fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
  usuario_regreso TINYINT NOT NULL DEFAULT 0,
  KEY idx_intervencion_usuario (usuario_id, fecha)
);

CREATE TABLE IF NOT EXISTS consentimientos (
  usuario_id INT PRIMARY KEY,
  avisar_companero TINYINT NOT NULL DEFAULT 1,
  notificaciones TINYINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS planes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  clave VARCHAR(20) NOT NULL UNIQUE,
  nombre VARCHAR(40) NOT NULL,
  dias_semana TINYINT NOT NULL,
  duracion_min VARCHAR(20) NOT NULL,
  ejercicios_rango VARCHAR(20) NOT NULL,
  series_rango VARCHAR(20) NOT NULL,
  rasgos JSON NULL
);
