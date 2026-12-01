import type { Db } from '../db/connection.ts'
import { armarCuota } from '../domain/cargos.ts'
import { evaluarSolicitud, RATIO_CUOTA_INGRESO_MAX, SCORE_MINIMO } from '../domain/evaluacion.ts'
import { ModalidadFactory } from '../domain/fabrica-modalidades.ts'
import type { ModalidadPrestamo } from '../domain/modalidades.ts'
import { Prestamo } from '../domain/prestamo.ts'
import type { ProveedorRiesgo } from '../domain/riesgo.ts'
import type { CatalogoRepositorio } from '../repositories/catalogo.ts'
import type { ClienteRepositorio } from '../repositories/clientes.ts'
import type { ConfiguracionRepositorio } from '../repositories/configuracion.ts'
import type { PrestamoCargado, PrestamoRepositorio } from '../repositories/prestamos.ts'
import { diasEntre } from '../utils/dates.ts'
import { NotFoundError, OperacionNoPermitidaException, ValidationError } from '../utils/errors.ts'
import { round2, soles } from '../utils/money.ts'
import { crearObservadores } from './observadores.ts'

export interface EntradaCotizacion {
  clienteId: number
  modalidad: string
  monto: number
  plazoMeses: number
  cargos: string[]
}

interface Contexto {
  prestamo: Prestamo
  modalidad: ModalidadPrestamo
  cargado: PrestamoCargado
}

export class PrestamoService {
  constructor(
    private readonly db: Db,
    private readonly prestamos: PrestamoRepositorio,
    private readonly clientes: ClienteRepositorio,
    private readonly catalogo: CatalogoRepositorio,
    private readonly config: ConfiguracionRepositorio,
    private readonly riesgo: ProveedorRiesgo,
  ) {}

  /* ------------------------- utilidades internas ------------------------- */

  private modalidadDe(codigo: string): ModalidadPrestamo {
    const params = this.catalogo.modalidad(codigo)
    if (!params) throw new NotFoundError('La modalidad indicada no existe.')
    return ModalidadFactory.crear(params)
  }

  private cargar(codigo: string, usuarioId: number): Contexto {
    const cargado = this.prestamos.cargar(codigo)
    if (!cargado) throw new NotFoundError('Préstamo no encontrado.')
    const prestamo = new Prestamo(cargado.datos, cargado.cuotas)
    crearObservadores(this.db, usuarioId).forEach((o) => prestamo.suscribir(o))
    return { prestamo, modalidad: this.modalidadDe(cargado.datos.modalidadCodigo), cargado }
  }

  private seleccionarCargos(codigos: string[]) {
    const unicos = [...new Set(codigos)]
    const catalogo = this.catalogo.cargos()
    const desconocidos = unicos.filter((c) => !catalogo.some((x) => x.codigo === c))
    if (desconocidos.length) throw new ValidationError(`Cargo no válido: ${desconocidos.join(', ')}.`)
    return catalogo.filter((c) => unicos.includes(c.codigo))
  }

  /* ------------------------------ solicitud ------------------------------ */

  /** Calcula la cuota con sus cargos (Factory + Decorator) sin registrar nada. */
  cotizar(entrada: EntradaCotizacion) {
    const cliente = this.clientes.obtener(entrada.clienteId)
    if (!cliente) throw new NotFoundError('Cliente no encontrado.')
    const modalidad = this.modalidadDe(entrada.modalidad)
    modalidad.validar(cliente, entrada.monto, entrada.plazoMeses)

    const cargos = this.seleccionarCargos(entrada.cargos)
    const lineas = armarCuota(modalidad, cargos).desglose(entrada.monto, entrada.plazoMeses)
    const cuotaBase = lineas[0].monto
    const cargosMensuales = round2(lineas.slice(1).reduce((s, l) => s + l.monto, 0))
    return {
      modalidad: modalidad.params.codigo,
      tea: modalidad.params.tea,
      cuotaBase,
      cargosMensuales,
      cuotaTotal: round2(cuotaBase + cargosMensuales),
      lineas,
      descripcion: lineas.map((l) => l.nombre).join(' + '),
    }
  }

  solicitar(entrada: EntradaCotizacion, usuarioId: number): string {
    return this.db.transaction(() => {
      const cot = this.cotizar(entrada)
      const fecha = this.config.fechaSistema()
      const { codigo } = this.prestamos.insertar({
        clienteId: entrada.clienteId, modalidadCodigo: entrada.modalidad, monto: entrada.monto,
        plazoMeses: entrada.plazoMeses, tea: cot.tea, cuotaBase: cot.cuotaBase, cargosMensuales: cot.cargosMensuales,
        cuotaTotal: cot.cuotaTotal, fechaSolicitud: fecha, creadoPor: usuarioId,
        cargos: cot.lineas.slice(1).map((l) => ({ codigo: l.codigo, montoMensual: l.monto })),
      })
      const { prestamo, modalidad } = this.cargar(codigo, usuarioId)
      prestamo.notificar('SOLICITADO',
        `${modalidad.params.nombre} por ${soles(entrada.monto)} a ${entrada.plazoMeses} meses. Cuota: ${soles(cot.cuotaTotal)}`, fecha)
      return codigo
    })()
  }

  /* ----------------------- evaluación y decisiones ----------------------- */

  private evaluacionDe(ctx: Contexto) {
    const { prestamo, cargado } = ctx
    if (prestamo.datos.estado !== 'SOLICITADO') {
      throw new OperacionNoPermitidaException(`No se puede evaluar un préstamo en estado ${prestamo.datos.estado}.`)
    }
    const reporte = this.riesgo.consultar(cargado.dni)
    const resultado = evaluarSolicitud(reporte, prestamo.datos.cuotaTotal, cargado.ingresoMensual)
    return { reporte, resultado }
  }

  /** Consulta la central de riesgos (Adapter) y aplica las reglas; no cambia el estado. */
  evaluar(codigo: string) {
    const ctx = this.cargar(codigo, 0)
    const { reporte, resultado } = this.evaluacionDe(ctx)
    return {
      codigo,
      score: reporte.score,
      deudaVigente: reporte.deudaVigente,
      calificacion: reporte.calificacion,
      scoreMinimo: SCORE_MINIMO,
      cuotaTotal: ctx.prestamo.datos.cuotaTotal,
      ingresoMensual: ctx.cargado.ingresoMensual,
      ratioCuotaIngreso: resultado.ratioCuotaIngreso,
      ratioMaximo: RATIO_CUOTA_INGRESO_MAX,
      cumple: resultado.cumple,
      motivos: resultado.motivos,
    }
  }

  aprobar(codigo: string, usuarioId: number): void {
    this.db.transaction(() => {
      const ctx = this.cargar(codigo, usuarioId)
      const { resultado } = this.evaluacionDe(ctx)
      if (!resultado.cumple) throw new ValidationError(`No se puede aprobar: ${resultado.motivos.join('; ')}.`)
      ctx.prestamo.aprobar(this.config.fechaSistema())
      this.prestamos.guardar(ctx.prestamo)
    })()
  }

  rechazar(codigo: string, motivo: string, usuarioId: number): void {
    this.db.transaction(() => {
      const ctx = this.cargar(codigo, usuarioId)
      ctx.prestamo.rechazar(motivo, this.config.fechaSistema())
      this.prestamos.guardar(ctx.prestamo)
    })()
  }

  desembolsar(codigo: string, usuarioId: number): void {
    this.db.transaction(() => {
      const ctx = this.cargar(codigo, usuarioId)
      ctx.prestamo.desembolsar(this.config.fechaSistema())
      this.prestamos.guardar(ctx.prestamo)
    })()
  }

  eliminar(codigo: string, usuarioId: number): void {
    this.db.transaction(() => {
      const ctx = this.cargar(codigo, usuarioId)
      if (!ctx.prestamo.permiteEliminar) {
        throw new OperacionNoPermitidaException(`No se puede eliminar un préstamo en estado ${ctx.prestamo.datos.estado}.`)
      }
      ctx.prestamo.notificar('ELIMINADO', 'Solicitud eliminada del sistema.', this.config.fechaSistema())
      this.prestamos.eliminar(ctx.prestamo.datos.id)
    })()
  }

  /* -------------------------------- pagos -------------------------------- */

  vistaPago(codigo: string) {
    const { prestamo, modalidad, cargado } = this.cargar(codigo, 0)
    const fecha = this.config.fechaSistema()
    const estado = prestamo.datos.estado
    const puedePagar = estado === 'VIGENTE' || estado === 'EN_MORA'
    const prev = puedePagar ? prestamo.previsualizarPago(fecha, modalidad) : null
    return {
      codigo, estado, clienteNombre: prestamo.datos.cliente.nombre, dni: cargado.dni,
      plazoMeses: prestamo.datos.plazoMeses, fechaSistema: fecha,
      reglaPenalidad: modalidad.params.reglaPenalidad,
      puedePagar: puedePagar && prev !== null,
      motivo: puedePagar ? null : `No se puede pagar cuotas de un préstamo en estado ${estado}.`,
      proxima: prev && {
        numero: prev.cuota.numero, vencimiento: prev.cuota.vencimiento, montoCuota: prev.cuota.cuotaTotal,
        diasAtraso: prev.diasAtraso, penalidad: prev.penalidad, total: prev.total,
      },
    }
  }

  pagar(codigo: string, usuarioId: number, registradoPor: string) {
    return this.db.transaction(() => {
      const ctx = this.cargar(codigo, usuarioId)
      const fecha = this.config.fechaSistema()
      const r = ctx.prestamo.pagarCuota(fecha, ctx.modalidad)
      this.prestamos.guardar(ctx.prestamo)
      this.prestamos.insertarPago(ctx.prestamo.datos.id, r.cuota.numero, fecha, r.diasAtraso, r.cuota.cuotaTotal, r.penalidad, r.total, usuarioId)
      return {
        codigo, clienteNombre: ctx.prestamo.datos.cliente.nombre, dni: ctx.cargado.dni,
        numeroCuota: r.cuota.numero, totalCuotas: ctx.prestamo.datos.plazoMeses, vencimiento: r.cuota.vencimiento,
        montoCuota: r.cuota.cuotaTotal, diasAtraso: r.diasAtraso, penalidad: r.penalidad, total: r.total,
        fechaPago: fecha, estadoPrestamo: ctx.prestamo.datos.estado, registradoPor,
      }
    })()
  }

  /* --------------------------------- mora -------------------------------- */

  verificarMoras(usuarioId: number): { fecha: string; marcados: string[] } {
    return this.db.transaction(() => {
      const fecha = this.config.fechaSistema()
      const marcados: string[] = []
      for (const codigo of this.prestamos.codigosPorEstado('VIGENTE')) {
        const ctx = this.cargar(codigo, usuarioId)
        if (ctx.prestamo.verificarMora(fecha)) {
          this.prestamos.guardar(ctx.prestamo)
          marcados.push(codigo)
        }
      }
      return { fecha, marcados }
    })()
  }

  listarMora() {
    const fecha = this.config.fechaSistema()
    return this.prestamos.codigosPorEstado('EN_MORA').map((codigo) => {
      const { prestamo, modalidad, cargado } = this.cargar(codigo, 0)
      const vencidas = prestamo.cuotasVencidas(fecha)
      const masAntigua = vencidas[0]?.vencimiento ?? fecha
      return {
        codigo, dni: cargado.dni, clienteNombre: prestamo.datos.cliente.nombre,
        cuotasVencidas: vencidas.length, diasAtraso: Math.max(0, diasEntre(masAntigua, fecha)),
        penalidadAcumulada: prestamo.penalidadAcumulada(fecha, modalidad),
      }
    })
  }

  avisarCobranzas(codigo: string, usuarioId: number): void {
    this.db.transaction(() => {
      const ctx = this.cargar(codigo, usuarioId)
      ctx.prestamo.avisarCobranzas(this.config.fechaSistema())
    })()
  }

  /* ------------------------------ consultas ------------------------------ */

  listar(filtros: { estado?: string; modalidad?: string; q?: string }) { return this.prestamos.listar(filtros) }

  detalle(codigo: string) {
    const { prestamo, modalidad, cargado } = this.cargar(codigo, 0)
    const d = prestamo.datos
    const fecha = this.config.fechaSistema()
    const cliente = this.clientes.obtener(cargado.clienteId)!
    const cargos = this.prestamos.cargosDe(d.id)
    const estado = d.estado
    return {
      codigo: d.codigo, estado,
      cliente: { id: cliente.id, dni: cliente.dni, nombre: d.cliente.nombre, correo: cliente.correo, celular: cliente.celular },
      modalidad: { codigo: modalidad.params.codigo, nombre: modalidad.params.nombre, reglaPenalidad: modalidad.params.reglaPenalidad },
      monto: d.monto, plazoMeses: d.plazoMeses, tea: d.tea,
      cuotaBase: d.cuotaBase, cargosMensuales: d.cargosMensuales, cuotaTotal: d.cuotaTotal,
      descripcionCuota: ['Cuota base', ...cargos.map((c) => c.nombre)].join(' + '),
      cargos,
      motivoRechazo: d.motivoRechazo, fechaAprobacion: d.fechaAprobacion, fechaDesembolso: d.fechaDesembolso,
      cuotasPagadas: prestamo.cuotasPagadas(),
      saldoCapital: prestamo.cuotas.length ? prestamo.saldoCapital() : d.monto,
      penalidadAcumulada: prestamo.penalidadAcumulada(fecha, modalidad),
      cuotas: prestamo.cuotas.map((c) => ({
        ...c, situacion: c.estado === 'PAGADA' ? 'PAGADA' : c.vencimiento < fecha ? 'VENCIDA' : 'PENDIENTE',
      })),
      eventos: this.prestamos.eventosDe(d.id),
      permite: {
        evaluar: estado === 'SOLICITADO',
        desembolsar: estado === 'APROBADO',
        pagar: estado === 'VIGENTE' || estado === 'EN_MORA',
        eliminar: prestamo.permiteEliminar,
      },
    }
  }
}
