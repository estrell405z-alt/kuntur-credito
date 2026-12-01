/**
 * Carga una base de datos de DEMOSTRACIÓN para exponer el sistema.
 * Uso: npm run db:demo   (borra la base actual y la reemplaza; detén el servidor antes).
 *
 * Todo se crea con los mismos servicios que usa la aplicación, simulando el paso del tiempo con la
 * fecha del sistema, así cuotas, penalidades, estados y notificaciones son consistentes.
 * Las fechas son relativas a "hoy", por lo que la demo siempre se ve actual.
 */
import fs from 'node:fs'
import { config } from '../config.ts'
import { crearServicios } from '../container.ts'
import { hoyISO, sumarDias, sumarMeses } from '../utils/dates.ts'
import { abrirBase } from './connection.ts'

for (const sufijo of ['', '-wal', '-shm']) fs.rmSync(config.dbPath + sufijo, { force: true })
const db = abrirBase(config.dbPath)
const s = crearServicios(db)

const ASESOR = 1
const CAJERO = 2
const NOMBRE_CAJERO = 'Mariluz Diana Cusacani Tarapa'
const HOY = hoyISO()
const mes = (n: number, dias = 0) => sumarDias(sumarMeses(HOY, n), dias)

/* ------------------------------- clientes ------------------------------- */
const clientes = [
  { dni: '70123456', nombres: 'Ana', apellidos: 'Quispe Mamani', correo: 'ana.quispe@mail.com', celular: '951111111', ingresoMensual: 3500, esEstudiante: false, score: 720, deuda: 1500, calif: 'NOR' },
  { dni: '72456789', nombres: 'Luis', apellidos: 'Condori Flores', correo: 'luis.condori@mail.com', celular: '952222222', ingresoMensual: 2200, esEstudiante: true, score: 690, deuda: 0, calif: 'NOR' },
  { dni: '40876543', nombres: 'Pedro', apellidos: 'Ramos García', correo: 'pedro.ramos@mail.com', celular: '953333333', ingresoMensual: 5800, esEstudiante: false, score: 480, deuda: 8000, calif: 'DEF' },
  { dni: '45678901', nombres: 'Rosa', apellidos: 'Huanca Torres', correo: 'rosa.huanca@mail.com', celular: '954444444', ingresoMensual: 4200, esEstudiante: false, score: 780, deuda: 0, calif: 'NOR' },
  { dni: '41235678', nombres: 'Carlos', apellidos: 'Mendoza Rojas', correo: 'carlos.mendoza@mail.com', celular: '955555555', ingresoMensual: 6500, esEstudiante: false, score: 740, deuda: 2200, calif: 'NOR' },
  { dni: '46789012', nombres: 'María Fernanda', apellidos: 'Salazar Vega', correo: 'mafe.salazar@mail.com', celular: '956666666', ingresoMensual: 1800, esEstudiante: true, score: 655, deuda: 0, calif: 'NOR' },
  { dni: '43210987', nombres: 'Jorge', apellidos: 'Paredes Linares', correo: 'jorge.paredes@mail.com', celular: '957777777', ingresoMensual: 9500, esEstudiante: false, score: 810, deuda: 0, calif: 'NOR' },
  { dni: '47654321', nombres: 'Lucía', apellidos: 'Torres Cabrera', correo: 'lucia.torres@mail.com', celular: '958888888', ingresoMensual: 3000, esEstudiante: false, score: 700, deuda: 500, calif: 'NOR' },
  { dni: '48123456', nombres: 'Diego', apellidos: 'Chávez Ruiz', correo: 'diego.chavez@mail.com', celular: '959999999', ingresoMensual: 2800, esEstudiante: false, score: 610, deuda: 3000, calif: 'CPP' },
  { dni: '44556677', nombres: 'Sofía', apellidos: 'Ramírez León', correo: 'sofia.ramirez@mail.com', celular: '950123456', ingresoMensual: 5200, esEstudiante: false, score: 750, deuda: 0, calif: 'NOR' },
]
const insRiesgo = db.prepare('INSERT OR REPLACE INTO central_riesgos (dni, score, deuda_vigente, calificacion) VALUES (?, ?, ?, ?)')
const id: Record<string, number> = {}
for (const { score, deuda, calif, ...c } of clientes) {
  id[c.dni] = s.clientes.crear(c).id
  insRiesgo.run(c.dni, score, deuda, calif)
}

/* ----------------------- línea de tiempo cronológica ----------------------- */
interface Paso { fecha: string; orden: number; ejecutar: () => void }
const pasos: Paso[] = []
const en = (fecha: string, ejecutar: () => void) => pasos.push({ fecha, orden: pasos.length, ejecutar })

/** Solicita (2 días antes), aprueba (1 día antes) y desembolsa en `desembolso`. Devuelve una función que da el código. */
function prestamoDesembolsado(dni: string, modalidad: string, monto: number, plazoMeses: number, cargos: string[], desembolso: string) {
  const ref = { codigo: '' }
  en(sumarDias(desembolso, -2), () => { ref.codigo = s.prestamos.solicitar({ clienteId: id[dni], modalidad, monto, plazoMeses, cargos }, ASESOR) })
  en(sumarDias(desembolso, -1), () => s.prestamos.aprobar(ref.codigo, ASESOR))
  en(desembolso, () => s.prestamos.desembolsar(ref.codigo, ASESOR))
  return ref
}
const pagarCuota = (ref: { codigo: string }, fecha: string) => en(fecha, () => s.prestamos.pagar(ref.codigo, CAJERO, NOMBRE_CAJERO))

// Ana · Personal · al día (5 de 12 cuotas pagadas, la siguiente vence hoy)
const ana = prestamoDesembolsado('70123456', 'PERSONAL', 10000, 12, ['DESGRAVAMEN'], mes(-5))
for (let n = 1; n <= 4; n++) pagarCuota(ana, mes(-5 + n))

// Rosa · Hipotecario · al día (8 de 180 cuotas pagadas)
const rosa = prestamoDesembolsado('45678901', 'HIPOTECARIO', 150000, 180, ['VIDA'], mes(-8))
for (let n = 1; n <= 7; n++) pagarCuota(rosa, mes(-8 + n))

// Jorge · Vehicular · al día (1 de 48 pagada)
const jorge = prestamoDesembolsado('43210987', 'VEHICULAR', 60000, 48, ['DESGRAVAMEN', 'VIDA'], mes(-2))
pagarCuota(jorge, mes(-1))

// Lucía · Personal · CANCELADO (6 de 6 cuotas pagadas a tiempo)
const lucia = prestamoDesembolsado('47654321', 'PERSONAL', 1500, 6, [], mes(-8))
for (let n = 1; n <= 6; n++) pagarCuota(lucia, mes(-8 + n))

// Luis · Estudiantil · EN MORA (pagó 2 cuotas; la 3.ª está vencida)
const luis = prestamoDesembolsado('72456789', 'ESTUDIANTIL', 8000, 24, ['DESGRAVAMEN', 'ENVIO_FISICO'], mes(-4))
pagarCuota(luis, mes(-3))
pagarCuota(luis, mes(-2))
en(mes(-1, 3), () => s.prestamos.verificarMoras(ASESOR))
en(mes(-1, 4), () => s.prestamos.avisarCobranzas(luis.codigo, ASESOR))

// Diego · Personal · EN MORA (pagó la 1.ª con 9 días de atraso; la 2.ª y la 3.ª vencidas)
const diego = prestamoDesembolsado('48123456', 'PERSONAL', 6000, 12, ['DESGRAVAMEN'], mes(-4))
en(mes(-3, 9), () => s.prestamos.pagar(diego.codigo, CAJERO, NOMBRE_CAJERO))
en(mes(-2, 5), () => s.prestamos.verificarMoras(ASESOR))

// Sofía · Personal · VIGENTE con una cuota vencida SIN marcar: sirve para demostrar "Verificar moras" en vivo
prestamoDesembolsado('44556677', 'PERSONAL', 4000, 12, ['DESGRAVAMEN'], sumarDias(mes(-1), -20))

// Carlos · Personal · APROBADO, pendiente de desembolso (para demostrar "Desembolsar")
const carlos = { codigo: '' }
en(sumarDias(HOY, -3), () => { carlos.codigo = s.prestamos.solicitar({ clienteId: id['41235678'], modalidad: 'PERSONAL', monto: 15000, plazoMeses: 18, cargos: ['DESGRAVAMEN'] }, ASESOR) })
en(sumarDias(HOY, -2), () => s.prestamos.aprobar(carlos.codigo, ASESOR))

// Pedro · Personal · RECHAZADO (score 480 y calificación DEF)
const pedro = { codigo: '' }
en(sumarDias(HOY, -4), () => { pedro.codigo = s.prestamos.solicitar({ clienteId: id['40876543'], modalidad: 'PERSONAL', monto: 5000, plazoMeses: 12, cargos: [] }, ASESOR) })
en(sumarDias(HOY, -3), () => s.prestamos.rechazar(pedro.codigo, 'Score crediticio 480 menor al mínimo 600; Calificación SBS DEF no aceptada.', ASESOR))

// María Fernanda (Estudiantil) y Jorge (Hipotecario) · SOLICITADOS, listos para evaluar en vivo
en(sumarDias(HOY, -1), () => s.prestamos.solicitar({ clienteId: id['46789012'], modalidad: 'ESTUDIANTIL', monto: 5000, plazoMeses: 12, cargos: ['DESGRAVAMEN'] }, ASESOR))
en(HOY, () => s.prestamos.solicitar({ clienteId: id['43210987'], modalidad: 'HIPOTECARIO', monto: 120000, plazoMeses: 180, cargos: ['VIDA'] }, ASESOR))

/* -------------------------------- ejecución -------------------------------- */
pasos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden)
for (const p of pasos) {
  s.consultas.cambiarFechaSistema(p.fecha)
  p.ejecutar()
}
s.consultas.cambiarFechaSistema(HOY)

const resumen = db.prepare('SELECT estado, COUNT(*) AS n FROM prestamos GROUP BY estado ORDER BY estado').all() as { estado: string; n: number }[]
console.log(`Base de demostración lista en ${config.dbPath}`)
console.log(`  ${clientes.length} clientes · ${resumen.map((r) => `${r.n} ${r.estado}`).join(' · ')}`)
console.log(`  Fecha del sistema: ${HOY}`)
