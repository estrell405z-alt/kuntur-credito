import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { describe, it } from 'node:test'
import { crearApp } from '../app.ts'
import { crearServicios } from '../container.ts'
import { abrirBase } from '../db/connection.ts'
import { ModalidadFactory } from '../domain/fabrica-modalidades.ts'
import { ModalidadBase } from '../domain/modalidades.ts'
import { sumarMeses } from '../utils/dates.ts'

const nuevo = () => {
  const db = abrirBase(':memory:')
  const s = crearServicios(db)
  s.consultas.cargarDatosEjemplo()
  const cliente = (dni: string) => s.clientes.listar(dni)[0].id
  return { db, s, cliente }
}
const USUARIO = 1

describe('Cálculo de cuotas y cargos (Factory + Decorator)', () => {
  it('cuota personal S/ 10,000 a 12 meses con desgravamen = S/ 965.56', () => {
    const { s, cliente } = nuevo()
    const c = s.prestamos.cotizar({ clienteId: cliente('70123456'), modalidad: 'PERSONAL', monto: 10000, plazoMeses: 12, cargos: ['DESGRAVAMEN'] })
    assert.equal(c.cuotaBase, 957.86)
    assert.equal(c.cargosMensuales, 7.7)
    assert.equal(c.cuotaTotal, 965.56)
    assert.equal(c.descripcion, 'Cuota base + Seguro de desgravamen')
  })
  it('hipotecario S/ 250,000 a 240 meses con desgravamen y seguro de vida = S/ 2,395.56', () => {
    const { s, cliente } = nuevo()
    const c = s.prestamos.cotizar({ clienteId: cliente('45678901'), modalidad: 'HIPOTECARIO', monto: 250000, plazoMeses: 240, cargos: ['DESGRAVAMEN', 'VIDA'] })
    assert.equal(c.cuotaTotal, 2395.56)
  })
  it('tres cargos se combinan en cualquier orden', () => {
    const { s, cliente } = nuevo()
    const a = s.prestamos.cotizar({ clienteId: cliente('70123456'), modalidad: 'PERSONAL', monto: 5000, plazoMeses: 12, cargos: ['DESGRAVAMEN', 'ENVIO_FISICO'] })
    const b = s.prestamos.cotizar({ clienteId: cliente('70123456'), modalidad: 'PERSONAL', monto: 5000, plazoMeses: 12, cargos: ['ENVIO_FISICO', 'DESGRAVAMEN'] })
    assert.equal(a.cuotaTotal, 492.78)
    assert.equal(a.cuotaTotal, b.cuotaTotal)
  })
  it('rechaza un cargo inexistente', () => {
    const { s, cliente } = nuevo()
    assert.throws(() => s.prestamos.cotizar({ clienteId: cliente('70123456'), modalidad: 'PERSONAL', monto: 5000, plazoMeses: 12, cargos: ['XYZ'] }), /Cargo no válido/)
  })
})

describe('Reglas de cada modalidad (polimorfismo)', () => {
  it('estudiantil exige condición de estudiante', () => {
    const { s, cliente } = nuevo()
    assert.throws(() => s.prestamos.cotizar({ clienteId: cliente('70123456'), modalidad: 'ESTUDIANTIL', monto: 5000, plazoMeses: 12, cargos: [] }), /acreditar condición de estudiante/)
  })
  it('hipotecario exige ingreso mínimo de S/ 2,500', () => {
    const { s, cliente } = nuevo()
    assert.throws(() => s.prestamos.cotizar({ clienteId: cliente('72456789'), modalidad: 'HIPOTECARIO', monto: 100000, plazoMeses: 120, cargos: [] }), /ingreso mensual mínimo/)
  })
  it('vehicular valida monto (10,000 a 250,000) y plazo (12 a 72)', () => {
    const { s, cliente } = nuevo()
    const base = { clienteId: cliente('70123456'), modalidad: 'VEHICULAR', cargos: [] }
    assert.throws(() => s.prestamos.cotizar({ ...base, monto: 5000, plazoMeses: 24 }), /monto debe estar entre/)
    assert.throws(() => s.prestamos.cotizar({ ...base, monto: 20000, plazoMeses: 100 }), /plazo debe estar entre/)
    assert.ok(s.prestamos.cotizar({ ...base, monto: 20000, plazoMeses: 48 }).cuotaTotal > 0)
  })
  it('penalizaciones distintas con 19 días de atraso', () => {
    const { s } = nuevo()
    const factory = (c: string) => ModalidadFactory.crear(s.catalogo.modalidad(c)!)
    assert.equal(factory('PERSONAL').calcularPenalizacion(965.56, 19), 33.35)
    assert.equal(factory('ESTUDIANTIL').calcularPenalizacion(374.3, 19), 2.62)
    assert.equal(factory('ESTUDIANTIL').calcularPenalizacion(374.3, 4), 0)
    assert.equal(factory('VEHICULAR').calcularPenalizacion(1000, 10), 42)
    assert.equal(factory('HIPOTECARIO').calcularPenalizacion(1000, 10000), 50)
    assert.equal(factory('PERSONAL').calcularPenalizacion(965.56, 0), 0)
  })
  it('una modalidad nueva se agrega sin tocar el núcleo (OCP)', () => {
    class PrestamoMoto extends ModalidadBase {}
    ModalidadFactory.registrar('MOTO', PrestamoMoto)
    const m = ModalidadFactory.crear({ ...nuevo().s.catalogo.modalidad('PERSONAL')!, codigo: 'MOTO' })
    assert.ok(m instanceof PrestamoMoto)
  })
})

describe('Ciclo de vida del préstamo (State + Observer)', () => {
  it('flujo completo: solicitud → aprobación → desembolso → mora → pago con penalidad → regularizado', () => {
    const { s, cliente } = nuevo()
    s.consultas.cambiarFechaSistema('2026-03-01')
    const cod = s.prestamos.solicitar({ clienteId: cliente('70123456'), modalidad: 'PERSONAL', monto: 10000, plazoMeses: 12, cargos: ['DESGRAVAMEN'] }, USUARIO)
    assert.equal(cod, 'PR-0001')
    assert.throws(() => s.prestamos.pagar(cod, USUARIO, 'x'), /estado SOLICITADO/)
    assert.throws(() => s.prestamos.desembolsar(cod, USUARIO), /estado SOLICITADO/)

    const ev = s.prestamos.evaluar(cod)
    assert.equal(ev.cumple, true)
    s.prestamos.aprobar(cod, USUARIO)
    assert.throws(() => s.prestamos.aprobar(cod, USUARIO), /estado APROBADO/)
    assert.throws(() => s.prestamos.eliminar(cod, USUARIO), /estado APROBADO/)

    s.prestamos.desembolsar(cod, USUARIO)
    const d = s.prestamos.detalle(cod)
    assert.equal(d.estado, 'VIGENTE')
    assert.equal(d.cuotas.length, 12)
    assert.equal(d.cuotas[0].vencimiento, '2026-04-01')
    assert.equal(d.cuotas[0].amortizacion, 736.82)
    assert.equal(d.cuotas[0].interes, 221.04)
    assert.equal(d.cuotas[11].cuotaTotal, 965.54)
    assert.equal(d.cuotas[11].saldo, 0)

    s.consultas.cambiarFechaSistema('2026-04-20')
    assert.deepEqual(s.prestamos.verificarMoras(USUARIO).marcados, [cod])
    assert.equal(s.prestamos.detalle(cod).estado, 'EN_MORA')
    const pago = s.prestamos.pagar(cod, USUARIO, 'Cajera')
    assert.equal(pago.diasAtraso, 19)
    assert.equal(pago.penalidad, 33.35)
    assert.equal(pago.total, 998.91)
    assert.equal(pago.estadoPrestamo, 'VIGENTE')
    assert.equal(s.prestamos.detalle(cod).cuotasPagadas, 1)

    const canales = s.consultas.notificaciones().map((n) => (n as { canal: string }).canal)
    for (const c of ['CORREO', 'SMS', 'COBRANZAS', 'AUDITORIA']) assert.ok(canales.includes(c), `falta canal ${c}`)
  })

  it('un cliente con score 480 y calificación DEF no puede aprobarse', () => {
    const { s, cliente } = nuevo()
    const cod = s.prestamos.solicitar({ clienteId: cliente('40876543'), modalidad: 'PERSONAL', monto: 5000, plazoMeses: 12, cargos: [] }, USUARIO)
    const ev = s.prestamos.evaluar(cod)
    assert.equal(ev.cumple, false)
    assert.match(ev.motivos.join(' '), /Score crediticio 480 menor al mínimo 600/)
    assert.match(ev.motivos.join(' '), /Calificación SBS DEF no aceptada/)
    assert.throws(() => s.prestamos.aprobar(cod, USUARIO), /No se puede aprobar/)
    s.prestamos.rechazar(cod, 'Score insuficiente', USUARIO)
    assert.throws(() => s.prestamos.desembolsar(cod, USUARIO), /estado RECHAZADO/)
    s.prestamos.eliminar(cod, USUARIO)
    assert.throws(() => s.prestamos.detalle(cod), /no encontrado/)
  })

  it('la cuota no puede superar el 40 % del ingreso', () => {
    const { s, cliente } = nuevo()
    const cod = s.prestamos.solicitar({ clienteId: cliente('72456789'), modalidad: 'ESTUDIANTIL', monto: 30000, plazoMeses: 24, cargos: [] }, USUARIO)
    const ev = s.prestamos.evaluar(cod)
    assert.equal(ev.cumple, false)
    assert.match(ev.motivos[0], /supera el máximo de 40 %/)
  })

  it('un cliente con préstamos no se puede eliminar', () => {
    const { s, cliente } = nuevo()
    s.prestamos.solicitar({ clienteId: cliente('70123456'), modalidad: 'PERSONAL', monto: 1000, plazoMeses: 6, cargos: [] }, USUARIO)
    assert.throws(() => s.clientes.eliminar(cliente('70123456')), /No se puede eliminar un cliente con préstamos/)
  })

  it('pagar todas las cuotas cancela el préstamo', () => {
    const { s, cliente } = nuevo()
    s.consultas.cambiarFechaSistema('2026-01-15')
    const cod = s.prestamos.solicitar({ clienteId: cliente('45678901'), modalidad: 'PERSONAL', monto: 1000, plazoMeses: 6, cargos: [] }, USUARIO)
    s.prestamos.aprobar(cod, USUARIO)
    s.prestamos.desembolsar(cod, USUARIO)
    for (let i = 0; i < 6; i++) s.prestamos.pagar(cod, USUARIO, 'x')
    assert.equal(s.prestamos.detalle(cod).estado, 'CANCELADO')
    assert.throws(() => s.prestamos.pagar(cod, USUARIO, 'x'), /estado CANCELADO/)
  })
})

describe('Fechas', () => {
  it('suma meses respetando el fin de mes', () => {
    assert.equal(sumarMeses('2026-01-31', 1), '2026-02-28')
    assert.equal(sumarMeses('2026-01-31', 2), '2026-03-31')
    assert.equal(sumarMeses('2026-11-30', 3), '2027-02-28')
  })
})

describe('API: autenticación y permisos por rol', () => {
  it('inicia sesión con el nombre de usuario o el nombre completo y respeta los roles', async () => {
    const { db } = nuevo()
    const servidor = crearApp(db).listen(0)
    const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`
    const login = (usuario: string, clave: string) =>
      fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario, clave }) })
    try {
      assert.equal((await fetch(`${base}/prestamos`)).status, 401)
      assert.equal((await login('estrellita', 'incorrecta')).status, 401)

      const rAsesor = await login('Estrellita Madueño Ventura', 'U23243208')
      assert.equal(rAsesor.status, 200)
      assert.equal(((await rAsesor.json()) as { usuario: { rol: string } }).usuario.rol, 'ASESOR')
      const cookieAsesor = rAsesor.headers.get('set-cookie')!.split(';')[0]
      assert.equal((await fetch(`${base}/clientes`, { headers: { cookie: cookieAsesor } })).status, 200)

      const rCajero = await login('mariluz', 'U25218769')
      assert.equal(rCajero.status, 200)
      const cookieCajero = rCajero.headers.get('set-cookie')!.split(';')[0]
      assert.equal((await fetch(`${base}/clientes`, { headers: { cookie: cookieCajero } })).status, 403)
      assert.equal((await fetch(`${base}/prestamos`, { headers: { cookie: cookieCajero } })).status, 200)
      assert.equal((await fetch(`${base}/mora/verificar`, { method: 'POST', headers: { cookie: cookieCajero } })).status, 403)
    } finally {
      servidor.close()
    }
  })
})
