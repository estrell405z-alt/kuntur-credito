import type { Db } from '../db/connection.ts'

export interface Cliente {
  id: number
  dni: string
  nombres: string
  apellidos: string
  correo: string
  celular: string
  ingresoMensual: number
  esEstudiante: boolean
  prestamos: number
}

export type DatosCliente = Omit<Cliente, 'id' | 'prestamos'>

const SELECT = `
  SELECT c.id, c.dni, c.nombres, c.apellidos, c.correo, c.celular,
         c.ingreso_mensual AS ingresoMensual, c.es_estudiante AS esEstudiante,
         (SELECT COUNT(*) FROM prestamos p WHERE p.cliente_id = c.id) AS prestamos
  FROM clientes c`

const mapear = (f: Omit<Cliente, 'esEstudiante'> & { esEstudiante: number }): Cliente => ({ ...f, esEstudiante: f.esEstudiante === 1 })

export class ClienteRepositorio {
  constructor(private readonly db: Db) {}

  listar(q?: string, estudiante?: boolean): Cliente[] {
    const filas = this.db.prepare(
      `${SELECT}
       WHERE (@q IS NULL OR c.dni LIKE @like OR (c.nombres || ' ' || c.apellidos) LIKE @like)
         AND (@est IS NULL OR c.es_estudiante = @est)
       ORDER BY c.apellidos, c.nombres`,
    ).all({ q: q || null, like: `%${q ?? ''}%`, est: estudiante === undefined ? null : Number(estudiante) })
    return (filas as Parameters<typeof mapear>[0][]).map(mapear)
  }

  obtener(id: number): Cliente | undefined {
    const f = this.db.prepare(`${SELECT} WHERE c.id = ?`).get(id)
    return f ? mapear(f as Parameters<typeof mapear>[0]) : undefined
  }

  obtenerPorDni(dni: string): Cliente | undefined {
    const f = this.db.prepare(`${SELECT} WHERE c.dni = ?`).get(dni)
    return f ? mapear(f as Parameters<typeof mapear>[0]) : undefined
  }

  crear(d: DatosCliente): number {
    const r = this.db.prepare(
      `INSERT INTO clientes (dni, nombres, apellidos, correo, celular, ingreso_mensual, es_estudiante)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(d.dni, d.nombres, d.apellidos, d.correo, d.celular, d.ingresoMensual, Number(d.esEstudiante))
    return Number(r.lastInsertRowid)
  }

  actualizar(id: number, d: DatosCliente): void {
    this.db.prepare(
      `UPDATE clientes SET dni = ?, nombres = ?, apellidos = ?, correo = ?, celular = ?,
              ingreso_mensual = ?, es_estudiante = ?, actualizado_en = datetime('now') WHERE id = ?`,
    ).run(d.dni, d.nombres, d.apellidos, d.correo, d.celular, d.ingresoMensual, Number(d.esEstudiante), id)
  }

  eliminar(id: number): void {
    this.db.prepare('DELETE FROM clientes WHERE id = ?').run(id)
  }
}
