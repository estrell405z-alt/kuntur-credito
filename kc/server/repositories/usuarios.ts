import type { Db } from '../db/connection.ts'
import { normalizarTexto } from '../utils/password.ts'

export interface UsuarioRow {
  id: number
  usuario: string
  nombre: string
  rol: 'ASESOR' | 'CAJERO'
  passwordHash: string
}

const SELECT = `SELECT id, usuario, nombre_completo AS nombre, rol, password_hash AS passwordHash FROM usuarios`

export class UsuarioRepositorio {
  constructor(private readonly db: Db) {}

  /** Acepta el usuario corto ("estrellita") o el nombre completo, sin importar tildes ni mayúsculas. */
  buscarPorLogin(texto: string): UsuarioRow | undefined {
    const t = normalizarTexto(texto)
    return this.db.prepare(`${SELECT} WHERE activo = 1 AND (usuario = ? OR nombre_normalizado = ?)`).get(t, t) as UsuarioRow | undefined
  }

  crearSesion(tokenHash: string, usuarioId: number, expiraEn: string): void {
    this.db.prepare('INSERT INTO sesiones (token_hash, usuario_id, expira_en) VALUES (?, ?, ?)').run(tokenHash, usuarioId, expiraEn)
  }

  buscarPorSesion(tokenHash: string, ahora: string): UsuarioRow | undefined {
    return this.db.prepare(
      `SELECT u.id, u.usuario, u.nombre_completo AS nombre, u.rol, u.password_hash AS passwordHash
       FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
       WHERE s.token_hash = ? AND s.expira_en > ? AND u.activo = 1`,
    ).get(tokenHash, ahora) as UsuarioRow | undefined
  }

  eliminarSesion(tokenHash: string): void {
    this.db.prepare('DELETE FROM sesiones WHERE token_hash = ?').run(tokenHash)
  }

  limpiarExpiradas(ahora: string): void {
    this.db.prepare('DELETE FROM sesiones WHERE expira_en <= ?').run(ahora)
  }
}
