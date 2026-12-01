export const money = (n: number): string =>
  `S/ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** "2026-04-01" → "01/04/2026" */
export const fecha = (iso: string | null | undefined): string => (iso ? iso.split('-').reverse().join('/') : '—')

export const fechaLarga = (iso: string): string => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-PE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
}

/** Marca de tiempo de SQLite (UTC) → hora local legible. */
export const fechaHora = (sql: string): string =>
  new Date(sql.replace(' ', 'T') + 'Z').toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })

export const porcentaje = (fraccion: number, decimales = 2): string => `${(fraccion * 100).toFixed(decimales)} %`

export const primerNombre = (nombre: string): string => nombre.split(' ')[0]

export const iniciales = (nombre: string): string =>
  nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export const ETIQUETA_EVENTO: Record<string, string> = {
  SOLICITADO: 'Solicitud registrada', APROBADO: 'Préstamo aprobado', RECHAZADO: 'Solicitud rechazada',
  DESEMBOLSADO: 'Desembolso realizado', PAGO_REGISTRADO: 'Pago registrado', EN_MORA: 'Préstamo en mora',
  REGULARIZADO: 'Préstamo regularizado', CANCELADO: 'Préstamo cancelado', AVISO_COBRANZAS: 'Aviso a cobranzas',
  ELIMINADO: 'Solicitud eliminada',
}
