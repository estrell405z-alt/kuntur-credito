import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto'

/** Hash con scrypt + sal aleatoria. Formato: `sal:hash` (hex). */
export function hashPassword(clave: string): string {
  const sal = randomBytes(16).toString('hex')
  const hash = scryptSync(clave, sal, 64).toString('hex')
  return `${sal}:${hash}`
}

export function verificarPassword(clave: string, almacenado: string): boolean {
  const [sal, hash] = almacenado.split(':')
  if (!sal || !hash) return false
  const esperado = Buffer.from(hash, 'hex')
  const calculado = scryptSync(clave, sal, esperado.length)
  return timingSafeEqual(esperado, calculado)
}

export const sha256 = (texto: string): string => createHash('sha256').update(texto).digest('hex')

/** Minúsculas, sin tildes y sin espacios repetidos: permite iniciar sesión con el nombre completo. */
export const normalizarTexto = (t: string): string =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')
