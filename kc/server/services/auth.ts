import { randomBytes } from 'node:crypto'
import { config } from '../config.ts'
import type { UsuarioRepositorio, UsuarioRow } from '../repositories/usuarios.ts'
import { AppError, UnauthorizedError } from '../utils/errors.ts'
import { hashPassword, sha256, verificarPassword } from '../utils/password.ts'

export interface UsuarioSesion {
  id: number
  usuario: string
  nombre: string
  rol: 'ASESOR' | 'CAJERO'
}

const MAX_INTENTOS = 5
const VENTANA_MS = 15 * 60_000
const HASH_FALSO = hashPassword('sin-usuario') // iguala el tiempo de respuesta cuando el usuario no existe

const publico = (u: UsuarioRow): UsuarioSesion => ({ id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol })
const sqlFecha = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ')

export class AuthService {
  private intentos = new Map<string, { n: number; hasta: number }>()

  constructor(private readonly usuarios: UsuarioRepositorio) {}

  login(usuario: string, clave: string, ip: string): { token: string; usuario: UsuarioSesion } {
    const llave = `${ip}|${usuario.toLowerCase()}`
    const reg = this.intentos.get(llave)
    if (reg && reg.hasta > Date.now() && reg.n >= MAX_INTENTOS) {
      throw new AppError('Demasiados intentos fallidos. Espera unos minutos e inténtalo otra vez.', 429)
    }

    const fila = this.usuarios.buscarPorLogin(usuario)
    const ok = verificarPassword(clave, fila?.passwordHash ?? HASH_FALSO) && fila !== undefined
    if (!ok) {
      const n = reg && reg.hasta > Date.now() ? reg.n + 1 : 1
      this.intentos.set(llave, { n, hasta: Date.now() + VENTANA_MS })
      throw new UnauthorizedError('Usuario o contraseña incorrectos.')
    }
    this.intentos.delete(llave)

    this.usuarios.limpiarExpiradas(sqlFecha(new Date()))
    const token = randomBytes(32).toString('base64url')
    const expira = new Date(Date.now() + config.sessionHours * 3_600_000)
    this.usuarios.crearSesion(sha256(token), fila.id, sqlFecha(expira))
    return { token, usuario: publico(fila) }
  }

  usuarioDeSesion(token: string | undefined): UsuarioSesion | undefined {
    if (!token) return undefined
    const fila = this.usuarios.buscarPorSesion(sha256(token), sqlFecha(new Date()))
    return fila ? publico(fila) : undefined
  }

  logout(token: string | undefined): void {
    if (token) this.usuarios.eliminarSesion(sha256(token))
  }
}
