import type { Db } from './connection.ts'
import { hashPassword, normalizarTexto } from '../utils/password.ts'
import { hoyISO } from '../utils/dates.ts'

/** Datos iniciales: usuarios del equipo, catálogo de productos y cargos. Es idempotente. */
export function sembrar(db: Db): void {
  const tx = db.transaction(() => {
    const yaHayUsuarios = (db.prepare('SELECT COUNT(*) AS n FROM usuarios').get() as { n: number }).n > 0
    if (!yaHayUsuarios) {
      const usuarios = [
        { usuario: 'estrellita', nombre: 'Estrellita Madueño Ventura', rol: 'ASESOR', clave: 'U23243208' },
        { usuario: 'mariluz', nombre: 'Mariluz Diana Cusacani Tarapa', rol: 'CAJERO', clave: 'U25218769' },
      ]
      const insU = db.prepare(
        `INSERT INTO usuarios (usuario, nombre_completo, nombre_normalizado, rol, password_hash)
         VALUES (?, ?, ?, ?, ?)`,
      )
      for (const u of usuarios) {
        insU.run(u.usuario, u.nombre, normalizarTexto(u.nombre), u.rol, hashPassword(u.clave))
      }
    }

    const insM = db.prepare(
      `INSERT OR IGNORE INTO modalidades (codigo, nombre, descripcion, tea, monto_min, monto_max, plazo_min, plazo_max,
         ingreso_minimo, solo_estudiantes, tolerancia_dias, penalidad_diaria, penalidad_fija, regla_penalidad)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    insM.run('PERSONAL', 'Kuntur Personal', 'Para eso que tienes en mente.', 0.3, 500, 50000, 6, 60, 0, 0, 0, 0.001, 15,
      '0.10 % diario sobre la cuota más S/ 15.00 de gastos de cobranza')
    insM.run('ESTUDIANTIL', 'Kuntur Estudia', 'Invierte en tu próximo gran paso.', 0.12, 500, 30000, 6, 96, 0, 1, 5, 0.0005, 0,
      '0.05 % diario sobre la cuota, solo por los días posteriores a 5 días de tolerancia')
    insM.run('HIPOTECARIO', 'Kuntur Hogar', 'El lugar donde empieza tu futuro.', 0.09, 30000, 500000, 60, 300, 2500, 0, 0, 0.0004, 0,
      '0.04 % diario sobre la cuota, con tope del 5 % de la cuota')
    insM.run('VEHICULAR', 'Kuntur Auto', 'Nuevos caminos, nuevas posibilidades.', 0.14, 10000, 250000, 12, 72, 0, 0, 0, 0.0012, 30,
      '0.12 % diario sobre la cuota más S/ 30.00 de gastos de cobranza')

    const insC = db.prepare('INSERT OR IGNORE INTO cargos (codigo, nombre, tipo, valor) VALUES (?, ?, ?, ?)')
    insC.run('DESGRAVAMEN', 'Seguro de desgravamen', 'PORCENTAJE_MONTO', 0.00077)
    insC.run('VIDA', 'Seguro de vida', 'FIJO', 9.9)
    insC.run('ENVIO_FISICO', 'Comisión por envío físico del estado de cuenta', 'FIJO', 10)

    // Central de riesgos (sistema externo simulado) para los clientes de ejemplo.
    const insR = db.prepare('INSERT OR IGNORE INTO central_riesgos (dni, score, deuda_vigente, calificacion) VALUES (?, ?, ?, ?)')
    insR.run('70123456', 720, 1500, 'NOR')
    insR.run('72456789', 690, 0, 'NOR')
    insR.run('40876543', 480, 8000, 'DEF')
    insR.run('45678901', 780, 0, 'NOR')

    db.prepare('INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)').run('fecha_sistema', hoyISO())
  })
  tx()
}
