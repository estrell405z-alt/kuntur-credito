import type { Db } from '../db/connection.ts'
import type { ParametrosModalidad } from '../domain/modalidades.ts'
import type { DefinicionCargo } from '../domain/cargos.ts'

interface FilaModalidad {
  codigo: string; nombre: string; descripcion: string; tea: number; montoMin: number; montoMax: number
  plazoMin: number; plazoMax: number; ingresoMinimo: number; soloEstudiantes: number; toleranciaDias: number
  penalidadDiaria: number; penalidadFija: number; reglaPenalidad: string
}

const SELECT_M = `
  SELECT codigo, nombre, descripcion, tea, monto_min AS montoMin, monto_max AS montoMax, plazo_min AS plazoMin,
         plazo_max AS plazoMax, ingreso_minimo AS ingresoMinimo, solo_estudiantes AS soloEstudiantes,
         tolerancia_dias AS toleranciaDias, penalidad_diaria AS penalidadDiaria, penalidad_fija AS penalidadFija,
         regla_penalidad AS reglaPenalidad
  FROM modalidades WHERE activo = 1`

const mapear = (f: FilaModalidad): ParametrosModalidad => ({ ...f, soloEstudiantes: f.soloEstudiantes === 1 })

export interface Cargo extends DefinicionCargo {
  tipo: 'PORCENTAJE_MONTO' | 'FIJO'
}

export class CatalogoRepositorio {
  constructor(private readonly db: Db) {}

  modalidades(): ParametrosModalidad[] {
    return (this.db.prepare(`${SELECT_M} ORDER BY tea DESC`).all() as FilaModalidad[]).map(mapear)
  }

  modalidad(codigo: string): ParametrosModalidad | undefined {
    const f = this.db.prepare(`${SELECT_M} AND codigo = ?`).get(codigo) as FilaModalidad | undefined
    return f ? mapear(f) : undefined
  }

  cargos(): Cargo[] {
    return this.db.prepare('SELECT codigo, nombre, tipo, valor FROM cargos WHERE activo = 1 ORDER BY rowid').all() as Cargo[]
  }
}
