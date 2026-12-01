import { Router, type Request } from 'express'
import { config } from '../config.ts'
import type { Servicios } from '../container.ts'
import { requiereRol, requiereSesion, tokenDe } from '../middleware/auth.ts'
import { NotFoundError } from '../utils/errors.ts'
import { esquemaCliente, esquemaFecha, esquemaLogin, esquemaRechazo, esquemaSolicitud } from './esquemas.ts'

const id = (req: Request): number => {
  const n = Number(req.params.id)
  if (!Number.isInteger(n) || n <= 0) throw new NotFoundError('Recurso no encontrado.')
  return n
}
const texto = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const codigo = (req: Request): string => String(req.params.codigo)

export function crearRouterApi(s: Servicios): Router {
  const api = Router()
  const sesion = requiereSesion(s)
  const asesor = requiereRol('ASESOR')

  /* ---------- autenticación ---------- */
  api.post('/auth/login', (req, res) => {
    const { usuario, clave } = esquemaLogin.parse(req.body)
    const r = s.auth.login(usuario, clave, req.ip ?? 'desconocida')
    const cookie = [
      `${config.cookieName}=${encodeURIComponent(r.token)}`, 'HttpOnly', 'SameSite=Strict', 'Path=/',
      `Max-Age=${config.sessionHours * 3600}`, ...(config.secureCookies ? ['Secure'] : []),
    ]
    res.setHeader('Set-Cookie', cookie.join('; ')).json({ usuario: r.usuario })
  })
  api.post('/auth/logout', (req, res) => {
    s.auth.logout(tokenDe(req))
    res.setHeader('Set-Cookie', `${config.cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`).json({ ok: true })
  })
  api.get('/auth/me', sesion, (req, res) => { res.json({ usuario: req.usuario }) })

  // Todo lo que sigue requiere sesión.
  api.use(sesion)

  /* ---------- panel y catálogos ---------- */
  api.get('/panel', (_req, res) => { res.json(s.consultas.panel()) })
  api.get('/modalidades', (_req, res) => { res.json(s.catalogo.modalidades()) })
  api.get('/cargos', (_req, res) => { res.json(s.catalogo.cargos()) })
  api.get('/fecha-sistema', (_req, res) => { res.json({ fecha: s.consultas.fechaSistema() }) })

  /* ---------- clientes (asesor) ---------- */
  api.get('/clientes', asesor, (req, res) => {
    const est = req.query.estudiante
    res.json(s.clientes.listar(texto(req.query.q), est === 'true' ? true : est === 'false' ? false : undefined))
  })
  api.post('/clientes', asesor, (req, res) => {
    res.status(201).json(s.clientes.crear(esquemaCliente.parse(req.body)))
  })
  api.put('/clientes/:id', asesor, (req, res) => {
    res.json(s.clientes.actualizar(id(req), esquemaCliente.parse(req.body)))
  })
  api.delete('/clientes/:id', asesor, (req, res) => {
    s.clientes.eliminar(id(req))
    res.json({ ok: true })
  })

  /* ---------- préstamos ---------- */
  api.get('/prestamos', (req, res) => {
    res.json(s.prestamos.listar({ estado: texto(req.query.estado), modalidad: texto(req.query.modalidad), q: texto(req.query.q) }))
  })
  api.post('/prestamos/cotizacion', asesor, (req, res) => {
    res.json(s.prestamos.cotizar(esquemaSolicitud.parse(req.body)))
  })
  api.post('/prestamos', asesor, (req, res) => {
    const cod = s.prestamos.solicitar(esquemaSolicitud.parse(req.body), req.usuario!.id)
    res.status(201).json({ codigo: cod })
  })
  api.get('/prestamos/:codigo', (req, res) => { res.json(s.prestamos.detalle(codigo(req))) })
  api.get('/prestamos/:codigo/evaluacion', asesor, (req, res) => { res.json(s.prestamos.evaluar(codigo(req))) })
  api.post('/prestamos/:codigo/aprobar', asesor, (req, res) => {
    s.prestamos.aprobar(codigo(req), req.usuario!.id)
    res.json(s.prestamos.detalle(codigo(req)))
  })
  api.post('/prestamos/:codigo/rechazar', asesor, (req, res) => {
    s.prestamos.rechazar(codigo(req), esquemaRechazo.parse(req.body).motivo, req.usuario!.id)
    res.json(s.prestamos.detalle(codigo(req)))
  })
  api.post('/prestamos/:codigo/desembolsar', asesor, (req, res) => {
    s.prestamos.desembolsar(codigo(req), req.usuario!.id)
    res.json(s.prestamos.detalle(codigo(req)))
  })
  api.delete('/prestamos/:codigo', asesor, (req, res) => {
    s.prestamos.eliminar(codigo(req), req.usuario!.id)
    res.json({ ok: true })
  })

  /* ---------- pagos (asesor y cajero) ---------- */
  api.get('/prestamos/:codigo/pago', (req, res) => { res.json(s.prestamos.vistaPago(codigo(req))) })
  api.post('/prestamos/:codigo/pagos', (req, res) => {
    res.status(201).json(s.prestamos.pagar(codigo(req), req.usuario!.id, req.usuario!.nombre))
  })

  /* ---------- mora, notificaciones y configuración (asesor) ---------- */
  api.get('/mora', asesor, (_req, res) => { res.json(s.prestamos.listarMora()) })
  api.post('/mora/verificar', asesor, (req, res) => { res.json(s.prestamos.verificarMoras(req.usuario!.id)) })
  api.post('/mora/:codigo/notificar', asesor, (req, res) => {
    s.prestamos.avisarCobranzas(codigo(req), req.usuario!.id)
    res.json({ ok: true })
  })
  api.get('/notificaciones', asesor, (req, res) => { res.json(s.consultas.notificaciones(texto(req.query.canal))) })
  api.put('/fecha-sistema', asesor, (req, res) => {
    res.json({ fecha: s.consultas.cambiarFechaSistema(esquemaFecha.parse(req.body).fecha) })
  })
  api.post('/datos-ejemplo', asesor, (_req, res) => { res.json(s.consultas.cargarDatosEjemplo()) })

  return api
}
