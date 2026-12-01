import { OperacionNoPermitidaException } from '../utils/errors.ts'
import { diasEntre, sumarMeses } from '../utils/dates.ts'
import { round2 } from '../utils/money.ts'
import { crearEstado, type EstadoPrestamo, type ResultadoPago } from './estados.ts'
import { tasaMensual, type ModalidadPrestamo } from './modalidades.ts'
import type { Cuota, InfoCliente, NombreEstado, ObservadorPrestamo, TipoEvento } from './tipos.ts'

export interface DatosPrestamo {
  id: number
  codigo: string
  cliente: InfoCliente
  modalidadCodigo: string
  monto: number
  plazoMeses: number
  tea: number
  cuotaBase: number
  cargosMensuales: number
  cuotaTotal: number
  estado: NombreEstado
  motivoRechazo: string | null
  fechaAprobacion: string | null
  fechaDesembolso: string | null
}

/** Entidad de dominio: sujeto del Observer y contexto del State. No conoce la base de datos. */
export class Prestamo {
  private estado: EstadoPrestamo
  private observadores: ObservadorPrestamo[] = []

  constructor(public readonly datos: DatosPrestamo, public cuotas: Cuota[] = []) {
    this.estado = crearEstado(datos.estado)
  }

  suscribir(o: ObservadorPrestamo): void { this.observadores.push(o) }

  get permiteEliminar(): boolean { return this.estado.permiteEliminar }

  /* ---- operaciones delegadas al estado ---- */
  aprobar(fecha: string): void { this.estado.aprobar(this, fecha) }
  rechazar(motivo: string, fecha: string): void { this.estado.rechazar(this, motivo, fecha) }
  desembolsar(fecha: string): void { this.estado.desembolsar(this, fecha) }
  pagarCuota(fecha: string, modalidad: ModalidadPrestamo): ResultadoPago { return this.estado.pagarCuota(this, fecha, modalidad) }
  verificarMora(fecha: string): boolean { return this.estado.verificarMora(this, fecha) }

  /** Un aviso manual solo tiene sentido para un préstamo en mora. */
  avisarCobranzas(fecha: string): void {
    if (this.datos.estado !== 'EN_MORA') {
      throw new OperacionNoPermitidaException(`No se puede avisar a cobranzas un préstamo en estado ${this.datos.estado}.`)
    }
    this.notificar('AVISO_COBRANZAS', 'Aviso manual al área de cobranzas por cuotas vencidas.', fecha)
  }

  cambiarEstado(nuevo: NombreEstado, evento: TipoEvento, detalle: string, fecha: string): void {
    this.datos.estado = nuevo
    this.estado = crearEstado(nuevo)
    this.notificar(evento, detalle, fecha)
  }

  notificar(tipo: TipoEvento, detalle: string, fecha: string): void {
    const evento = {
      tipo, detalle, fecha,
      prestamoId: this.datos.id, codigo: this.datos.codigo, estado: this.datos.estado, cliente: this.datos.cliente,
    }
    this.observadores.forEach((o) => o.actualizar(evento))
  }

  /* ---- cronograma (GRASP Creador: el préstamo tiene los datos para crear sus cuotas) ---- */
  generarCronograma(fechaDesembolso: string): void {
    const d = this.datos
    const i = tasaMensual(d.tea)
    let saldo = d.monto
    this.cuotas = Array.from({ length: d.plazoMeses }, (_, k) => {
      const numero = k + 1
      const interes = round2(saldo * i)
      const amortizacion = numero === d.plazoMeses ? saldo : round2(d.cuotaBase - interes)
      saldo = round2(saldo - amortizacion)
      return {
        numero, interes, amortizacion, saldo,
        vencimiento: sumarMeses(fechaDesembolso, numero),
        cargos: d.cargosMensuales,
        cuotaTotal: round2(amortizacion + interes + d.cargosMensuales),
        estado: 'PENDIENTE' as const,
        fechaPago: null,
      }
    })
  }

  /* ---- consultas ---- */
  siguienteCuotaPendiente(): Cuota | undefined { return this.cuotas.find((c) => c.estado === 'PENDIENTE') }
  cuotasVencidas(fecha: string): Cuota[] { return this.cuotas.filter((c) => c.estado === 'PENDIENTE' && c.vencimiento < fecha) }
  cuotasPagadas(): number { return this.cuotas.filter((c) => c.estado === 'PAGADA').length }

  saldoCapital(): number {
    const pagadas = this.cuotas.filter((c) => c.estado === 'PAGADA')
    return pagadas.length ? pagadas[pagadas.length - 1].saldo : this.datos.monto
  }

  /** Penalización de la siguiente cuota si se pagara en `fecha` (sin modificar nada). */
  previsualizarPago(fecha: string, modalidad: ModalidadPrestamo) {
    const cuota = this.siguienteCuotaPendiente()
    if (!cuota) return null
    const diasAtraso = Math.max(0, diasEntre(cuota.vencimiento, fecha))
    const penalidad = modalidad.calcularPenalizacion(cuota.cuotaTotal, diasAtraso)
    return { cuota, diasAtraso, penalidad, total: round2(cuota.cuotaTotal + penalidad) }
  }

  /** Suma de la penalización de cada cuota vencida y pendiente a la fecha dada. */
  penalidadAcumulada(fecha: string, modalidad: ModalidadPrestamo): number {
    return round2(
      this.cuotasVencidas(fecha).reduce((s, c) => s + modalidad.calcularPenalizacion(c.cuotaTotal, diasEntre(c.vencimiento, fecha)), 0),
    )
  }
}
