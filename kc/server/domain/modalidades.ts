import { ValidationError } from '../utils/errors.ts'
import { round2, soles } from '../utils/money.ts'
import type { PerfilCliente } from './tipos.ts'

export interface ParametrosModalidad {
  codigo: string
  nombre: string
  descripcion: string
  tea: number
  montoMin: number
  montoMax: number
  plazoMin: number
  plazoMax: number
  ingresoMinimo: number
  soloEstudiantes: boolean
  toleranciaDias: number
  penalidadDiaria: number
  penalidadFija: number
  reglaPenalidad: string
}

/* ---- ISP: tres contratos pequeños; cada cliente depende solo de lo que usa ---- */
export interface CalculadoraCuota {
  calcularCuota(monto: number, plazoMeses: number): number
}
export interface PoliticaPenalizacion {
  calcularPenalizacion(cuota: number, diasAtraso: number): number
}
export interface ReglaElegibilidad {
  /** Motivo por el que el cliente no puede acceder a la modalidad, o null si es elegible. */
  motivoInelegibilidad(cliente: PerfilCliente): string | null
  /** Valida cliente, monto y plazo; lanza ValidationError con un mensaje claro. */
  validar(cliente: PerfilCliente, monto: number, plazoMeses: number): void
}
export interface ModalidadPrestamo extends CalculadoraCuota, PoliticaPenalizacion, ReglaElegibilidad {
  readonly params: ParametrosModalidad
}

export const tasaMensual = (tea: number): number => Math.pow(1 + tea, 1 / 12) - 1

/** Cuota fija mensual por sistema francés a partir de la TEA. */
export function cuotaFrancesa(monto: number, plazoMeses: number, tea: number): number {
  const i = tasaMensual(tea)
  return round2((monto * i) / (1 - Math.pow(1 + i, -plazoMeses)))
}

/** Plantilla común: valida y calcula igual para todas; las subclases solo aportan lo propio. */
export abstract class ModalidadBase implements ModalidadPrestamo {
  constructor(public readonly params: ParametrosModalidad) {}

  calcularCuota(monto: number, plazoMeses: number): number {
    return cuotaFrancesa(monto, plazoMeses, this.params.tea)
  }

  /** Por defecto: porcentaje diario sobre la cuota más un cargo fijo de cobranza. */
  calcularPenalizacion(cuota: number, diasAtraso: number): number {
    if (diasAtraso <= 0) return 0
    return round2(cuota * this.params.penalidadDiaria * diasAtraso + this.params.penalidadFija)
  }

  motivoInelegibilidad(_cliente: PerfilCliente): string | null {
    return null
  }

  validar(cliente: PerfilCliente, monto: number, plazoMeses: number): void {
    const p = this.params
    const motivo = this.motivoInelegibilidad(cliente)
    if (motivo) throw new ValidationError(motivo)
    if (!Number.isFinite(monto) || monto < p.montoMin || monto > p.montoMax) {
      throw new ValidationError(`${p.nombre}: el monto debe estar entre ${soles(p.montoMin)} y ${soles(p.montoMax)}.`)
    }
    if (!Number.isInteger(plazoMeses) || plazoMeses < p.plazoMin || plazoMeses > p.plazoMax) {
      throw new ValidationError(`${p.nombre}: el plazo debe estar entre ${p.plazoMin} y ${p.plazoMax} meses.`)
    }
  }
}

export class PrestamoPersonal extends ModalidadBase {}

export class PrestamoEstudiantil extends ModalidadBase {
  override motivoInelegibilidad(c: PerfilCliente): string | null {
    return c.esEstudiante ? null : 'Préstamo estudiantil: el cliente debe acreditar condición de estudiante.'
  }
  /** Solo se penalizan los días posteriores a la tolerancia; sin cargo fijo. */
  override calcularPenalizacion(cuota: number, diasAtraso: number): number {
    const dias = diasAtraso - this.params.toleranciaDias
    return dias > 0 ? round2(cuota * this.params.penalidadDiaria * dias) : 0
  }
}

export class PrestamoHipotecario extends ModalidadBase {
  override motivoInelegibilidad(c: PerfilCliente): string | null {
    return c.ingresoMensual >= this.params.ingresoMinimo
      ? null
      : `Préstamo hipotecario: el ingreso mensual mínimo es ${soles(this.params.ingresoMinimo)}.`
  }
  /** Regla propia: porcentaje diario sobre la cuota con tope del 5 % de la cuota. */
  override calcularPenalizacion(cuota: number, diasAtraso: number): number {
    if (diasAtraso <= 0) return 0
    return round2(Math.min(cuota * this.params.penalidadDiaria * diasAtraso, cuota * 0.05))
  }
}

/** Kuntur Auto: se incorporó sin modificar el núcleo (solo esta clase y su registro en la fábrica). */
export class PrestamoVehicular extends ModalidadBase {}
