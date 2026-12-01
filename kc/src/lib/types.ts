export type Rol = 'ASESOR' | 'CAJERO'
export interface Usuario { id: number; usuario: string; nombre: string; rol: Rol }

export type Estado = 'SOLICITADO' | 'APROBADO' | 'VIGENTE' | 'EN_MORA' | 'CANCELADO' | 'RECHAZADO'

export interface Modalidad {
  codigo: string; nombre: string; descripcion: string; tea: number
  montoMin: number; montoMax: number; plazoMin: number; plazoMax: number
  ingresoMinimo: number; soloEstudiantes: boolean; toleranciaDias: number
  penalidadDiaria: number; penalidadFija: number; reglaPenalidad: string
}

export interface Cargo { codigo: string; nombre: string; tipo: 'PORCENTAJE_MONTO' | 'FIJO'; valor: number }

export interface Cliente {
  id: number; dni: string; nombres: string; apellidos: string; correo: string; celular: string
  ingresoMensual: number; esEstudiante: boolean; prestamos: number
}
export type DatosCliente = Omit<Cliente, 'id' | 'prestamos'>

export interface FilaPrestamo {
  codigo: string; estado: Estado; monto: number; plazoMeses: number; cuotaTotal: number
  modalidadCodigo: string; modalidadNombre: string; dni: string; clienteNombre: string; fechaSolicitud: string
}

export interface CuotaVista {
  numero: number; vencimiento: string; amortizacion: number; interes: number; cargos: number
  cuotaTotal: number; saldo: number; estado: 'PENDIENTE' | 'PAGADA'; fechaPago: string | null
  situacion: 'PAGADA' | 'VENCIDA' | 'PENDIENTE'
}

export interface DetallePrestamo {
  codigo: string; estado: Estado
  cliente: { id: number; dni: string; nombre: string; correo: string; celular: string }
  modalidad: { codigo: string; nombre: string; reglaPenalidad: string }
  monto: number; plazoMeses: number; tea: number; cuotaBase: number; cargosMensuales: number; cuotaTotal: number
  descripcionCuota: string
  cargos: { codigo: string; nombre: string; montoMensual: number }[]
  motivoRechazo: string | null; fechaAprobacion: string | null; fechaDesembolso: string | null
  cuotasPagadas: number; saldoCapital: number; penalidadAcumulada: number
  cuotas: CuotaVista[]
  eventos: { tipo: string; estado: string; detalle: string; fecha: string; creadoEn: string; usuario: string | null }[]
  permite: { evaluar: boolean; desembolsar: boolean; pagar: boolean; eliminar: boolean }
}

export interface Cotizacion {
  modalidad: string; tea: number; cuotaBase: number; cargosMensuales: number; cuotaTotal: number
  lineas: { codigo: string; nombre: string; monto: number }[]; descripcion: string
}

export interface Evaluacion {
  codigo: string; score: number; deudaVigente: number; calificacion: string; scoreMinimo: number
  cuotaTotal: number; ingresoMensual: number; ratioCuotaIngreso: number; ratioMaximo: number
  cumple: boolean; motivos: string[]
}

export interface VistaPago {
  codigo: string; estado: Estado; clienteNombre: string; dni: string; plazoMeses: number; fechaSistema: string
  reglaPenalidad: string; puedePagar: boolean; motivo: string | null
  proxima: { numero: number; vencimiento: string; montoCuota: number; diasAtraso: number; penalidad: number; total: number } | null
}

export interface Comprobante {
  codigo: string; clienteNombre: string; dni: string; numeroCuota: number; totalCuotas: number; vencimiento: string
  montoCuota: number; diasAtraso: number; penalidad: number; total: number; fechaPago: string
  estadoPrestamo: Estado; registradoPor: string
}

export interface FilaMora {
  codigo: string; dni: string; clienteNombre: string; cuotasVencidas: number; diasAtraso: number; penalidadAcumulada: number
}

export interface Notificacion {
  id: number; codigo: string; canal: 'CORREO' | 'SMS' | 'COBRANZAS' | 'AUDITORIA'
  destinatario: string; evento: string; mensaje: string; fecha: string; creadoEn: string
}

export interface Panel {
  fechaSistema: string
  kpis: { vigentes: number; pendientes: number; enMora: number; cartera: number }
  porModalidad: { codigo: string; nombre: string; total: number }[]
  porEstado: { estado: Estado; total: number }[]
  cuotasPorVencer: { codigo: string; clienteNombre: string; vencimiento: string; cuotaTotal: number; vencida: number }[]
  actividad: { codigo: string; tipo: string; estado: string; detalle: string; creadoEn: string }[]
  totalClientes: number
}
