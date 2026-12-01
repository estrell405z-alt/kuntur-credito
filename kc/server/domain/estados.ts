import { OperacionNoPermitidaException } from '../utils/errors.ts'
import { diasEntre } from '../utils/dates.ts'
import { round2 } from '../utils/money.ts'
import type { ModalidadPrestamo } from './modalidades.ts'
import type { Prestamo } from './prestamo.ts'
import type { Cuota, NombreEstado } from './tipos.ts'

export interface ResultadoPago {
  cuota: Cuota
  diasAtraso: number
  penalidad: number
  total: number
}

/** Patrón State: cada estado implementa solo las operaciones que admite. */
export interface EstadoPrestamo {
  readonly nombre: NombreEstado
  readonly permiteEliminar: boolean
  aprobar(p: Prestamo, fecha: string): void
  rechazar(p: Prestamo, motivo: string, fecha: string): void
  desembolsar(p: Prestamo, fecha: string): void
  pagarCuota(p: Prestamo, fecha: string, modalidad: ModalidadPrestamo): ResultadoPago
  verificarMora(p: Prestamo, fecha: string): boolean
}

abstract class EstadoBase implements EstadoPrestamo {
  abstract readonly nombre: NombreEstado
  readonly permiteEliminar: boolean = false

  private noPermitida(accion: string): never {
    throw new OperacionNoPermitidaException(`No se puede ${accion} un préstamo en estado ${this.nombre}.`)
  }
  aprobar(_p: Prestamo, _fecha: string): void { this.noPermitida('aprobar') }
  rechazar(_p: Prestamo, _motivo: string, _fecha: string): void { this.noPermitida('rechazar') }
  desembolsar(_p: Prestamo, _fecha: string): void { this.noPermitida('desembolsar') }
  pagarCuota(_p: Prestamo, _fecha: string, _m: ModalidadPrestamo): ResultadoPago { return this.noPermitida('pagar cuotas de') }
  verificarMora(_p: Prestamo, _fecha: string): boolean { return false }

  /** Lógica común de pago para los estados que lo admiten (VIGENTE y EN_MORA). */
  protected procesarPago(p: Prestamo, fecha: string, modalidad: ModalidadPrestamo): ResultadoPago {
    const cuota = p.siguienteCuotaPendiente()
    if (!cuota) this.noPermitida('pagar cuotas de')
    const diasAtraso = Math.max(0, diasEntre(cuota!.vencimiento, fecha))
    const penalidad = modalidad.calcularPenalizacion(cuota!.cuotaTotal, diasAtraso)
    cuota!.estado = 'PAGADA'
    cuota!.fechaPago = fecha
    const resultado: ResultadoPago = { cuota: cuota!, diasAtraso, penalidad, total: round2(cuota!.cuotaTotal + penalidad) }
    p.notificar('PAGO_REGISTRADO', `Pago de la cuota ${cuota!.numero} de ${p.datos.plazoMeses} registrado por S/ ${resultado.total.toFixed(2)}.`, fecha)
    if (!p.siguienteCuotaPendiente()) {
      p.cambiarEstado('CANCELADO', 'CANCELADO', 'Préstamo cancelado: se pagaron todas las cuotas.', fecha)
    } else if (p.datos.estado === 'EN_MORA' && p.cuotasVencidas(fecha).length === 0) {
      p.cambiarEstado('VIGENTE', 'REGULARIZADO', 'El préstamo se regularizó y vuelve a estar vigente.', fecha)
    }
    return resultado
  }
}

export class EstadoSolicitado extends EstadoBase {
  readonly nombre = 'SOLICITADO' as const
  override readonly permiteEliminar = true
  override aprobar(p: Prestamo, fecha: string): void {
    p.datos.fechaAprobacion = fecha
    p.cambiarEstado('APROBADO', 'APROBADO', 'Su préstamo fue aprobado. Pendiente de desembolso.', fecha)
  }
  override rechazar(p: Prestamo, motivo: string, fecha: string): void {
    p.datos.motivoRechazo = motivo
    p.cambiarEstado('RECHAZADO', 'RECHAZADO', `Su solicitud fue rechazada: ${motivo}`, fecha)
  }
}

export class EstadoAprobado extends EstadoBase {
  readonly nombre = 'APROBADO' as const
  override desembolsar(p: Prestamo, fecha: string): void {
    p.datos.fechaDesembolso = fecha
    p.generarCronograma(fecha)
    const primera = p.cuotas[0]
    p.cambiarEstado('VIGENTE', 'DESEMBOLSADO',
      `Se desembolsó S/ ${p.datos.monto.toFixed(2)}. Su primera cuota vence el ${primera.vencimiento}.`, fecha)
  }
}

export class EstadoVigente extends EstadoBase {
  readonly nombre = 'VIGENTE' as const
  override pagarCuota(p: Prestamo, fecha: string, m: ModalidadPrestamo): ResultadoPago { return this.procesarPago(p, fecha, m) }
  override verificarMora(p: Prestamo, fecha: string): boolean {
    if (p.cuotasVencidas(fecha).length === 0) return false
    p.cambiarEstado('EN_MORA', 'EN_MORA', `Tiene cuotas vencidas al ${fecha}. Se aplicará penalización.`, fecha)
    return true
  }
}

export class EstadoEnMora extends EstadoBase {
  readonly nombre = 'EN_MORA' as const
  override pagarCuota(p: Prestamo, fecha: string, m: ModalidadPrestamo): ResultadoPago { return this.procesarPago(p, fecha, m) }
}

export class EstadoCancelado extends EstadoBase {
  readonly nombre = 'CANCELADO' as const
}

export class EstadoRechazado extends EstadoBase {
  readonly nombre = 'RECHAZADO' as const
  override readonly permiteEliminar = true
}

const estados: Record<NombreEstado, () => EstadoPrestamo> = {
  SOLICITADO: () => new EstadoSolicitado(),
  APROBADO: () => new EstadoAprobado(),
  VIGENTE: () => new EstadoVigente(),
  EN_MORA: () => new EstadoEnMora(),
  CANCELADO: () => new EstadoCancelado(),
  RECHAZADO: () => new EstadoRechazado(),
}

export const crearEstado = (nombre: NombreEstado): EstadoPrestamo => estados[nombre]()
