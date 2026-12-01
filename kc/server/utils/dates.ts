/** Todas las fechas del dominio son cadenas ISO (YYYY-MM-DD) para evitar problemas de zona horaria. */
const pad = (n: number) => String(n).padStart(2, '0')
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const parse = (iso: string): [number, number, number] => {
  const [y, m, d] = iso.split('-').map(Number)
  return [y, m, d]
}

export function hoyISO(): string {
  const d = new Date()
  return toIso(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

export function esFechaISO(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
  const [y, m, d] = parse(valor)
  const f = new Date(Date.UTC(y, m - 1, d))
  return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d
}

/** Suma meses conservando el día; si el mes destino es más corto usa su último día. */
export function sumarMeses(iso: string, meses: number): string {
  const [y, m, d] = parse(iso)
  const total = m - 1 + meses
  const anio = y + Math.floor(total / 12)
  const mes = ((total % 12) + 12) % 12
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate()
  return toIso(anio, mes + 1, Math.min(d, ultimo))
}

export function sumarDias(iso: string, dias: number): string {
  const [y, m, d] = parse(iso)
  const f = new Date(Date.UTC(y, m - 1, d + dias))
  return toIso(f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate())
}

/** Días transcurridos desde `desde` hasta `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: string, hasta: string): number {
  const [y1, m1, d1] = parse(desde)
  const [y2, m2, d2] = parse(hasta)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
}
