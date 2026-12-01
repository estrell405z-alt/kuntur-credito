import type { Db } from '../db/connection.ts'
import type { ClienteRepositorio } from '../repositories/clientes.ts'
import type { ConfiguracionRepositorio } from '../repositories/configuracion.ts'
import { esFechaISO, sumarDias } from '../utils/dates.ts'
import { ValidationError } from '../utils/errors.ts'

const ESTADOS = ['VIGENTE', 'APROBADO', 'SOLICITADO', 'EN_MORA', 'CANCELADO', 'RECHAZADO']

/** Consultas de lectura para el panel, las notificaciones y la configuración. */
export class ConsultasService {
  constructor(
    private readonly db: Db,
    private readonly config: ConfiguracionRepositorio,
    private readonly clientes: ClienteRepositorio,
  ) {}

  panel() {
    const fecha = this.config.fechaSistema()
    const conteo = (estado: string) =>
      (this.db.prepare('SELECT COUNT(*) AS n FROM prestamos WHERE estado = ?').get(estado) as { n: number }).n
    const cartera = (this.db.prepare(
      "SELECT COALESCE(SUM(monto), 0) AS total FROM prestamos WHERE estado IN ('VIGENTE', 'EN_MORA')",
    ).get() as { total: number }).total

    return {
      fechaSistema: fecha,
      kpis: { vigentes: conteo('VIGENTE'), pendientes: conteo('SOLICITADO'), enMora: conteo('EN_MORA'), cartera },
      porModalidad: this.db.prepare(
        `SELECT m.codigo, m.nombre, COUNT(p.id) AS total
         FROM modalidades m LEFT JOIN prestamos p ON p.modalidad_codigo = m.codigo GROUP BY m.codigo ORDER BY m.tea DESC`,
      ).all(),
      porEstado: ESTADOS.map((estado) => ({ estado, total: conteo(estado) })),
      cuotasPorVencer: this.db.prepare(
        `SELECT p.codigo, c.nombres || ' ' || c.apellidos AS clienteNombre, q.vencimiento, q.cuota_total AS cuotaTotal,
                q.vencimiento < @hoy AS vencida
         FROM cuotas q JOIN prestamos p ON p.id = q.prestamo_id JOIN clientes c ON c.id = p.cliente_id
         WHERE q.estado = 'PENDIENTE' AND p.estado IN ('VIGENTE', 'EN_MORA') AND q.vencimiento <= @limite
           AND q.numero = (SELECT MIN(numero) FROM cuotas WHERE prestamo_id = p.id AND estado = 'PENDIENTE')
         ORDER BY q.vencimiento LIMIT 6`,
      ).all({ hoy: fecha, limite: sumarDias(fecha, 7) }),
      actividad: this.db.prepare(
        'SELECT prestamo_codigo AS codigo, tipo, estado, detalle, creado_en AS creadoEn FROM eventos ORDER BY id DESC LIMIT 6',
      ).all(),
      totalClientes: this.clientes.listar().length,
    }
  }

  notificaciones(canal?: string) {
    return this.db.prepare(
      `SELECT id, prestamo_codigo AS codigo, canal, destinatario, evento, mensaje, fecha_sistema AS fecha, creado_en AS creadoEn
       FROM notificaciones WHERE (@canal IS NULL OR canal = @canal) ORDER BY id DESC LIMIT 200`,
    ).all({ canal: canal ?? null })
  }

  fechaSistema(): string { return this.config.fechaSistema() }

  cambiarFechaSistema(fecha: string): string {
    if (!esFechaISO(fecha)) throw new ValidationError('La fecha no es válida.')
    this.config.guardarFechaSistema(fecha)
    return fecha
  }

  /** Agrega clientes de ejemplo (la central de riesgos simulada ya tiene sus reportes). */
  cargarDatosEjemplo(): { creados: number } {
    const ejemplos = [
      { dni: '70123456', nombres: 'Ana', apellidos: 'Quispe Mamani', correo: 'ana.quispe@mail.com', celular: '951111111', ingresoMensual: 3500, esEstudiante: false },
      { dni: '72456789', nombres: 'Luis', apellidos: 'Condori Flores', correo: 'luis.condori@mail.com', celular: '952222222', ingresoMensual: 2200, esEstudiante: true },
      { dni: '40876543', nombres: 'Pedro', apellidos: 'Ramos García', correo: 'pedro.ramos@mail.com', celular: '953333333', ingresoMensual: 5800, esEstudiante: false },
      { dni: '45678901', nombres: 'Rosa', apellidos: 'Huanca Torres', correo: 'rosa.huanca@mail.com', celular: '954444444', ingresoMensual: 4200, esEstudiante: false },
    ]
    let creados = 0
    for (const c of ejemplos) {
      if (!this.clientes.obtenerPorDni(c.dni)) { this.clientes.crear(c); creados++ }
    }
    return { creados }
  }
}
