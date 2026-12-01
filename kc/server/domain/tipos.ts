export type NombreEstado = 'SOLICITADO' | 'APROBADO' | 'VIGENTE' | 'EN_MORA' | 'CANCELADO' | 'RECHAZADO'

export type TipoEvento =
  | 'SOLICITADO' | 'APROBADO' | 'RECHAZADO' | 'DESEMBOLSADO' | 'PAGO_REGISTRADO'
  | 'EN_MORA' | 'REGULARIZADO' | 'CANCELADO' | 'AVISO_COBRANZAS' | 'ELIMINADO'

export interface InfoCliente {
  nombre: string
  correo: string
  celular: string
}

export interface PerfilCliente {
  ingresoMensual: number
  esEstudiante: boolean
}

export interface Cuota {
  numero: number
  vencimiento: string
  amortizacion: number
  interes: number
  cargos: number
  cuotaTotal: number
  saldo: number
  estado: 'PENDIENTE' | 'PAGADA'
  fechaPago: string | null
}

export interface EventoPrestamo {
  tipo: TipoEvento
  prestamoId: number
  codigo: string
  estado: NombreEstado
  cliente: InfoCliente
  detalle: string
  fecha: string
}

/** Observer: cualquier componente que quiera enterarse de los eventos de un préstamo. */
export interface ObservadorPrestamo {
  actualizar(evento: EventoPrestamo): void
}
