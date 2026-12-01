import path from 'node:path'

export const config = {
  port: Number(process.env.PORT ?? 3001),
  dbPath: process.env.DB_PATH ?? path.resolve('data', 'kuntur.db'),
  isProd: process.env.NODE_ENV === 'production',
  cookieName: 'kc_session',
  /** Duración de la sesión en horas. */
  sessionHours: 8,
  /** Activar solo si se publica detrás de HTTPS. */
  secureCookies: process.env.COOKIE_SECURE === 'true',
}
