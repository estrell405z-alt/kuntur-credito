import type { Db } from '../db/connection.ts'
import type { EventoPrestamo, ObservadorPrestamo, TipoEvento } from '../domain/tipos.ts'

type Canal = 'CORREO' | 'SMS' | 'COBRANZAS' | 'AUDITORIA'

/** Registra el mensaje en `notificaciones` (el envío real de correos/SMS queda simulado). */
class RegistroNotificaciones {
  constructor(private readonly db: Db) {}
  registrar(e: EventoPrestamo, canal: Canal, destinatario: string): void {
    this.db.prepare(
      `INSERT INTO notificaciones (prestamo_id, prestamo_codigo, canal, destinatario, evento, mensaje, fecha_sistema)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(e.prestamoId, e.codigo, canal, destinatario, e.tipo, e.detalle, e.fecha)
  }
}

/** Cada observador decide qué eventos le interesan; el préstamo no los conoce. */
abstract class ObservadorFiltrado implements ObservadorPrestamo {
  protected readonly registro: RegistroNotificaciones
  constructor(protected readonly db: Db, private readonly interes: ReadonlySet<TipoEvento> | null) {
    this.registro = new RegistroNotificaciones(db)
  }
  actualizar(e: EventoPrestamo): void {
    if (this.interes === null || this.interes.has(e.tipo)) this.entregar(e)
  }
  protected abstract entregar(e: EventoPrestamo): void
}

const AL_CLIENTE: TipoEvento[] = ['APROBADO', 'RECHAZADO', 'DESEMBOLSADO', 'EN_MORA', 'REGULARIZADO', 'CANCELADO']

export class NotificadorCorreo extends ObservadorFiltrado {
  constructor(db: Db) { super(db, new Set<TipoEvento>(['SOLICITADO', 'PAGO_REGISTRADO', ...AL_CLIENTE])) }
  protected entregar(e: EventoPrestamo): void { this.registro.registrar(e, 'CORREO', e.cliente.correo) }
}

export class NotificadorSms extends ObservadorFiltrado {
  constructor(db: Db) { super(db, new Set<TipoEvento>(AL_CLIENTE)) }
  protected entregar(e: EventoPrestamo): void { this.registro.registrar(e, 'SMS', e.cliente.celular) }
}

export class NotificadorCobranzas extends ObservadorFiltrado {
  constructor(db: Db) { super(db, new Set<TipoEvento>(['EN_MORA', 'REGULARIZADO', 'CANCELADO', 'AVISO_COBRANZAS'])) }
  protected entregar(e: EventoPrestamo): void { this.registro.registrar(e, 'COBRANZAS', 'Área de cobranzas') }
}

export class NotificadorAuditoria extends ObservadorFiltrado {
  constructor(db: Db) { super(db, null) }
  protected entregar(e: EventoPrestamo): void { this.registro.registrar(e, 'AUDITORIA', 'Auditoría interna') }
}

/** Historial del préstamo: guarda cada evento con el usuario que lo originó. */
export class RegistroHistorial implements ObservadorPrestamo {
  constructor(private readonly db: Db, private readonly usuarioId: number) {}
  actualizar(e: EventoPrestamo): void {
    this.db.prepare(
      `INSERT INTO eventos (prestamo_id, prestamo_codigo, tipo, estado, detalle, fecha_sistema, usuario_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(e.prestamoId, e.codigo, e.tipo, e.estado, e.detalle, e.fecha, this.usuarioId)
  }
}

export const crearObservadores = (db: Db, usuarioId: number): ObservadorPrestamo[] => [
  new RegistroHistorial(db, usuarioId),
  new NotificadorCorreo(db),
  new NotificadorSms(db),
  new NotificadorCobranzas(db),
  new NotificadorAuditoria(db),
]
