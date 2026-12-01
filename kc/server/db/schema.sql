-- =====================================================================
-- KunturCrédito · Esquema de base de datos (SQLite)
-- Convenciones: tasas y porcentajes como fracción (0.30 = 30 %),
-- fechas como texto ISO (YYYY-MM-DD), montos en soles con 2 decimales.
-- =====================================================================

-- ---------- Seguridad ----------
CREATE TABLE usuarios (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario            TEXT    NOT NULL UNIQUE,
  nombre_completo    TEXT    NOT NULL,
  nombre_normalizado TEXT    NOT NULL UNIQUE,
  rol                TEXT    NOT NULL CHECK (rol IN ('ASESOR', 'CAJERO')),
  password_hash      TEXT    NOT NULL,
  activo             INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  creado_en          TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sesiones (
  token_hash  TEXT    PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  expira_en   TEXT    NOT NULL,
  creado_en   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_sesiones_usuario ON sesiones (usuario_id);

-- ---------- Catálogos ----------
CREATE TABLE modalidades (
  codigo             TEXT    PRIMARY KEY,
  nombre             TEXT    NOT NULL,
  descripcion        TEXT    NOT NULL,
  tea                REAL    NOT NULL CHECK (tea > 0 AND tea < 1),
  monto_min          REAL    NOT NULL CHECK (monto_min > 0),
  monto_max          REAL    NOT NULL,
  plazo_min          INTEGER NOT NULL CHECK (plazo_min > 0),
  plazo_max          INTEGER NOT NULL,
  ingreso_minimo     REAL    NOT NULL DEFAULT 0 CHECK (ingreso_minimo >= 0),
  solo_estudiantes   INTEGER NOT NULL DEFAULT 0 CHECK (solo_estudiantes IN (0, 1)),
  tolerancia_dias    INTEGER NOT NULL DEFAULT 0 CHECK (tolerancia_dias >= 0),
  penalidad_diaria   REAL    NOT NULL DEFAULT 0 CHECK (penalidad_diaria >= 0),
  penalidad_fija     REAL    NOT NULL DEFAULT 0 CHECK (penalidad_fija >= 0),
  regla_penalidad    TEXT    NOT NULL,
  activo             INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  CHECK (monto_max >= monto_min),
  CHECK (plazo_max >= plazo_min)
);

CREATE TABLE cargos (
  codigo  TEXT PRIMARY KEY,
  nombre  TEXT NOT NULL,
  tipo    TEXT NOT NULL CHECK (tipo IN ('PORCENTAJE_MONTO', 'FIJO')),
  valor   REAL NOT NULL CHECK (valor >= 0),
  activo  INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1))
);

-- ---------- Clientes ----------
CREATE TABLE clientes (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  dni              TEXT    NOT NULL UNIQUE CHECK (length(dni) = 8 AND dni NOT GLOB '*[^0-9]*'),
  nombres          TEXT    NOT NULL,
  apellidos        TEXT    NOT NULL,
  correo           TEXT    NOT NULL,
  celular          TEXT    NOT NULL CHECK (length(celular) = 9 AND celular NOT GLOB '*[^0-9]*'),
  ingreso_mensual  REAL    NOT NULL CHECK (ingreso_mensual > 0),
  es_estudiante    INTEGER NOT NULL DEFAULT 0 CHECK (es_estudiante IN (0, 1)),
  creado_en        TEXT    NOT NULL DEFAULT (datetime('now')),
  actualizado_en   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ---------- Préstamos ----------
CREATE TABLE prestamos (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo            TEXT    NOT NULL UNIQUE,
  cliente_id        INTEGER NOT NULL REFERENCES clientes (id) ON DELETE RESTRICT,
  modalidad_codigo  TEXT    NOT NULL REFERENCES modalidades (codigo),
  monto             REAL    NOT NULL CHECK (monto > 0),
  plazo_meses       INTEGER NOT NULL CHECK (plazo_meses > 0),
  tea               REAL    NOT NULL,           -- tasa vigente al momento de la solicitud
  cuota_base        REAL    NOT NULL,
  cargos_mensuales  REAL    NOT NULL DEFAULT 0,
  cuota_total       REAL    NOT NULL,
  estado            TEXT    NOT NULL DEFAULT 'SOLICITADO'
                    CHECK (estado IN ('SOLICITADO', 'APROBADO', 'VIGENTE', 'EN_MORA', 'CANCELADO', 'RECHAZADO')),
  motivo_rechazo    TEXT,
  fecha_solicitud   TEXT    NOT NULL,
  fecha_aprobacion  TEXT,
  fecha_desembolso  TEXT,
  creado_por        INTEGER NOT NULL REFERENCES usuarios (id),
  creado_en         TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_prestamos_cliente ON prestamos (cliente_id);
CREATE INDEX idx_prestamos_estado  ON prestamos (estado);

CREATE TABLE prestamo_cargos (
  prestamo_id    INTEGER NOT NULL REFERENCES prestamos (id) ON DELETE CASCADE,
  cargo_codigo   TEXT    NOT NULL REFERENCES cargos (codigo),
  monto_mensual  REAL    NOT NULL,
  PRIMARY KEY (prestamo_id, cargo_codigo)
);

CREATE TABLE cuotas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  prestamo_id   INTEGER NOT NULL REFERENCES prestamos (id) ON DELETE CASCADE,
  numero        INTEGER NOT NULL CHECK (numero > 0),
  vencimiento   TEXT    NOT NULL,
  amortizacion  REAL    NOT NULL,
  interes       REAL    NOT NULL,
  cargos        REAL    NOT NULL DEFAULT 0,
  cuota_total   REAL    NOT NULL,
  saldo         REAL    NOT NULL,
  estado        TEXT    NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'PAGADA')),
  fecha_pago    TEXT,
  UNIQUE (prestamo_id, numero)
);
CREATE INDEX idx_cuotas_vencimiento ON cuotas (estado, vencimiento);

CREATE TABLE pagos (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  prestamo_id     INTEGER NOT NULL REFERENCES prestamos (id) ON DELETE CASCADE,
  cuota_id        INTEGER NOT NULL REFERENCES cuotas (id),
  fecha_pago      TEXT    NOT NULL,
  dias_atraso     INTEGER NOT NULL DEFAULT 0 CHECK (dias_atraso >= 0),
  monto_cuota     REAL    NOT NULL,
  penalidad       REAL    NOT NULL DEFAULT 0,
  total           REAL    NOT NULL,
  registrado_por  INTEGER NOT NULL REFERENCES usuarios (id),
  creado_en       TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_pagos_prestamo ON pagos (prestamo_id);

-- ---------- Trazabilidad (se conserva aunque se elimine el préstamo) ----------
CREATE TABLE eventos (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  prestamo_id      INTEGER REFERENCES prestamos (id) ON DELETE SET NULL,
  prestamo_codigo  TEXT    NOT NULL,
  tipo             TEXT    NOT NULL,
  estado           TEXT    NOT NULL,
  detalle          TEXT    NOT NULL,
  fecha_sistema    TEXT    NOT NULL,
  usuario_id       INTEGER REFERENCES usuarios (id),
  creado_en        TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_eventos_prestamo ON eventos (prestamo_id);

CREATE TABLE notificaciones (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  prestamo_id      INTEGER REFERENCES prestamos (id) ON DELETE SET NULL,
  prestamo_codigo  TEXT    NOT NULL,
  canal            TEXT    NOT NULL CHECK (canal IN ('CORREO', 'SMS', 'COBRANZAS', 'AUDITORIA')),
  destinatario     TEXT    NOT NULL,
  evento           TEXT    NOT NULL,
  mensaje          TEXT    NOT NULL,
  fecha_sistema    TEXT    NOT NULL,
  creado_en        TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_notificaciones_canal ON notificaciones (canal, id DESC);

-- ---------- Sistema externo simulado y configuración ----------
CREATE TABLE central_riesgos (
  dni            TEXT PRIMARY KEY,
  score          INTEGER NOT NULL CHECK (score BETWEEN 0 AND 999),
  deuda_vigente  REAL    NOT NULL CHECK (deuda_vigente >= 0),
  calificacion   TEXT    NOT NULL CHECK (calificacion IN ('NOR', 'CPP', 'DEF', 'DUD', 'PER'))
);

CREATE TABLE configuracion (
  clave  TEXT PRIMARY KEY,
  valor  TEXT NOT NULL
);
