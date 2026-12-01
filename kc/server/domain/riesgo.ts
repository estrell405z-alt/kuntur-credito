import type { Db } from '../db/connection.ts'

export interface ReporteCrediticio {
  score: number
  deudaVigente: number
  calificacion: string
}

/** Interfaz que espera el sistema (lo que queremos). */
export interface ProveedorRiesgo {
  consultar(dni: string): ReporteCrediticio
}

/**
 * Sistema externo simulado: no se puede modificar y responde texto plano
 * ("SCORE:720|DEUDA:1500.00|CALIF:NOR"). Para un DNI que no conoce, genera un
 * resultado determinístico a partir del número.
 */
export class CentralRiesgosExterna {
  constructor(private readonly db: Db) {}

  consultarHistorial(_tipoDocumento: string, numero: string): string {
    const fila = this.db.prepare('SELECT score, deuda_vigente, calificacion FROM central_riesgos WHERE dni = ?')
      .get(numero) as { score: number; deuda_vigente: number; calificacion: string } | undefined
    if (fila) return `SCORE:${fila.score}|DEUDA:${fila.deuda_vigente.toFixed(2)}|CALIF:${fila.calificacion}`
    const semilla = [...numero].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 100_003, 7)
    const score = 600 + (semilla % 221)
    return `SCORE:${score}|DEUDA:${((semilla % 40) * 100).toFixed(2)}|CALIF:${score >= 650 ? 'NOR' : 'CPP'}`
  }
}

/** Patrón Adapter: traduce el texto del proveedor al contrato ProveedorRiesgo. */
export class CentralRiesgoAdapter implements ProveedorRiesgo {
  constructor(private readonly externa: CentralRiesgosExterna) {}

  consultar(dni: string): ReporteCrediticio {
    const respuesta = this.externa.consultarHistorial('DNI', dni)
    const campos = Object.fromEntries(respuesta.split('|').map((p) => p.split(':'))) as Record<string, string>
    return { score: Number(campos.SCORE), deudaVigente: Number(campos.DEUDA), calificacion: campos.CALIF }
  }
}
