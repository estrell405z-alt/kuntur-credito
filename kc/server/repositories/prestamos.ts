import type { Db } from '../db/connection.ts'
import type { DatosPrestamo, Prestamo } from '../domain/prestamo.ts'
import type { Cuota, NombreEstado } from '../domain/tipos.ts'

export interface FilaListado {
  codigo: string
  estado: NombreEstado
  monto: number
  plazoMeses: number
  cuotaTotal: number
  modalidadCodigo: string
  modalidadNombre: string
  dni: string
  clienteNombre: string
  fechaSolicitud: string
}

export interface NuevoPrestamo {
  clienteId: number
  modalidadCodigo: string
  monto: number
  plazoMeses: number
  tea: number
  cuotaBase: number
  cargosMensuales: number
  cuotaTotal: number
  fechaSolicitud: string
  creadoPor: number
  cargos: { codigo: string; montoMensual: number }[]
}

export interface PrestamoCargado {
  datos: DatosPrestamo
  cuotas: Cuota[]
  clienteId: number
  dni: string
  ingresoMensual: number
  esEstudiante: boolean
}

export class PrestamoRepositorio {
  constructor(private readonly db: Db) {}

  listar(f: { estado?: string; modalidad?: string; q?: string }): FilaListado[] {
    return this.db.prepare(
      `SELECT p.codigo, p.estado, p.monto, p.plazo_meses AS plazoMeses, p.cuota_total AS cuotaTotal,
              p.modalidad_codigo AS modalidadCodigo, m.nombre AS modalidadNombre, c.dni,
              c.nombres || ' ' || c.apellidos AS clienteNombre, p.fecha_solicitud AS fechaSolicitud
       FROM prestamos p
       JOIN clientes c ON c.id = p.cliente_id
       JOIN modalidades m ON m.codigo = p.modalidad_codigo
       WHERE (@estado IS NULL OR p.estado = @estado)
         AND (@modalidad IS NULL OR p.modalidad_codigo = @modalidad)
         AND (@q IS NULL OR p.codigo LIKE @like OR c.dni LIKE @like OR (c.nombres || ' ' || c.apellidos) LIKE @like)
       ORDER BY p.id DESC`,
    ).all({ estado: f.estado ?? null, modalidad: f.modalidad ?? null, q: f.q || null, like: `%${f.q ?? ''}%` }) as FilaListado[]
  }

  insertar(n: NuevoPrestamo): { id: number; codigo: string } {
    const r = this.db.prepare(
      `INSERT INTO prestamos (codigo, cliente_id, modalidad_codigo, monto, plazo_meses, tea, cuota_base,
                              cargos_mensuales, cuota_total, fecha_solicitud, creado_por)
       VALUES ('TEMP', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(n.clienteId, n.modalidadCodigo, n.monto, n.plazoMeses, n.tea, n.cuotaBase, n.cargosMensuales, n.cuotaTotal, n.fechaSolicitud, n.creadoPor)
    const id = Number(r.lastInsertRowid)
    const codigo = `PR-${String(id).padStart(4, '0')}`
    this.db.prepare('UPDATE prestamos SET codigo = ? WHERE id = ?').run(codigo, id)
    const ins = this.db.prepare('INSERT INTO prestamo_cargos (prestamo_id, cargo_codigo, monto_mensual) VALUES (?, ?, ?)')
    n.cargos.forEach((c) => ins.run(id, c.codigo, c.montoMensual))
    return { id, codigo }
  }

  cargar(codigo: string): PrestamoCargado | undefined {
    const f = this.db.prepare(
      `SELECT p.id, p.codigo, p.cliente_id AS clienteId, p.modalidad_codigo AS modalidadCodigo, p.monto,
              p.plazo_meses AS plazoMeses, p.tea, p.cuota_base AS cuotaBase, p.cargos_mensuales AS cargosMensuales,
              p.cuota_total AS cuotaTotal, p.estado, p.motivo_rechazo AS motivoRechazo,
              p.fecha_aprobacion AS fechaAprobacion, p.fecha_desembolso AS fechaDesembolso,
              c.nombres || ' ' || c.apellidos AS clienteNombre, c.dni, c.correo, c.celular,
              c.ingreso_mensual AS ingresoMensual, c.es_estudiante AS esEstudiante
       FROM prestamos p JOIN clientes c ON c.id = p.cliente_id WHERE p.codigo = ?`,
    ).get(codigo) as (DatosPrestamo & { clienteNombre: string; dni: string; correo: string; celular: string; clienteId: number; ingresoMensual: number; esEstudiante: number }) | undefined
    if (!f) return undefined
    const { clienteNombre, dni, correo, celular, clienteId, ingresoMensual, esEstudiante, ...resto } = f
    const datos: DatosPrestamo = { ...resto, cliente: { nombre: clienteNombre, correo, celular } }
    return { datos, cuotas: this.cuotas(datos.id), clienteId, dni, ingresoMensual, esEstudiante: esEstudiante === 1 }
  }

  cuotas(prestamoId: number): Cuota[] {
    return this.db.prepare(
      `SELECT numero, vencimiento, amortizacion, interes, cargos, cuota_total AS cuotaTotal, saldo, estado, fecha_pago AS fechaPago
       FROM cuotas WHERE prestamo_id = ? ORDER BY numero`,
    ).all(prestamoId) as Cuota[]
  }

  cargosDe(prestamoId: number): { codigo: string; nombre: string; montoMensual: number }[] {
    return this.db.prepare(
      `SELECT pc.cargo_codigo AS codigo, c.nombre, pc.monto_mensual AS montoMensual
       FROM prestamo_cargos pc JOIN cargos c ON c.codigo = pc.cargo_codigo WHERE pc.prestamo_id = ? ORDER BY c.rowid`,
    ).all(prestamoId) as { codigo: string; nombre: string; montoMensual: number }[]
  }

  eventosDe(prestamoId: number) {
    return this.db.prepare(
      `SELECT e.tipo, e.estado, e.detalle, e.fecha_sistema AS fecha, e.creado_en AS creadoEn, u.nombre_completo AS usuario
       FROM eventos e LEFT JOIN usuarios u ON u.id = e.usuario_id WHERE e.prestamo_id = ? ORDER BY e.id DESC`,
    ).all(prestamoId) as { tipo: string; estado: string; detalle: string; fecha: string; creadoEn: string; usuario: string | null }[]
  }

  /** Persiste el estado y las cuotas del préstamo de dominio (insertar o actualizar). */
  guardar(p: Prestamo): void {
    const d = p.datos
    this.db.prepare(
      `UPDATE prestamos SET estado = ?, motivo_rechazo = ?, fecha_aprobacion = ?, fecha_desembolso = ? WHERE id = ?`,
    ).run(d.estado, d.motivoRechazo, d.fechaAprobacion, d.fechaDesembolso, d.id)
    const up = this.db.prepare(
      `INSERT INTO cuotas (prestamo_id, numero, vencimiento, amortizacion, interes, cargos, cuota_total, saldo, estado, fecha_pago)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (prestamo_id, numero) DO UPDATE SET estado = excluded.estado, fecha_pago = excluded.fecha_pago`,
    )
    p.cuotas.forEach((c) => up.run(d.id, c.numero, c.vencimiento, c.amortizacion, c.interes, c.cargos, c.cuotaTotal, c.saldo, c.estado, c.fechaPago))
  }

  insertarPago(prestamoId: number, numeroCuota: number, fecha: string, diasAtraso: number, montoCuota: number, penalidad: number, total: number, usuarioId: number): void {
    const cuota = this.db.prepare('SELECT id FROM cuotas WHERE prestamo_id = ? AND numero = ?').get(prestamoId, numeroCuota) as { id: number }
    this.db.prepare(
      `INSERT INTO pagos (prestamo_id, cuota_id, fecha_pago, dias_atraso, monto_cuota, penalidad, total, registrado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(prestamoId, cuota.id, fecha, diasAtraso, montoCuota, penalidad, total, usuarioId)
  }

  eliminar(id: number): void {
    this.db.prepare('DELETE FROM prestamos WHERE id = ?').run(id)
  }

  codigosPorEstado(estado: NombreEstado): string[] {
    return (this.db.prepare('SELECT codigo FROM prestamos WHERE estado = ? ORDER BY id').all(estado) as { codigo: string }[]).map((r) => r.codigo)
  }
}
