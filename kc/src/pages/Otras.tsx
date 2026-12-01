import { useEffect, useState } from 'react'
import { Boton, Campo, Cargando, Confirmacion, ErrorCarga, Icono, Tarjeta, Titulo, Vacio } from '../components/ui'
import { api, ApiError, consulta } from '../lib/api'
import { ETIQUETA_EVENTO, fecha, fechaHora, money, porcentaje } from '../lib/format'
import { useAviso, useCarga } from '../lib/hooks'
import type { Modalidad, Notificacion } from '../lib/types'

export function Productos() {
  const { datos, error, cargando, recargar } = useCarga(() => api.get<Modalidad[]>('/modalidades'))
  if (cargando && !datos) return <Cargando />
  if (error || !datos) return <ErrorCarga mensaje={error} reintentar={recargar} />
  const condicion = (m: Modalidad) =>
    m.soloEstudiantes ? 'Exclusivo para estudiantes acreditados' : m.ingresoMinimo > 0 ? `Ingreso mínimo ${money(m.ingresoMinimo)}` : 'Sujeto a evaluación crediticia'
  return (
    <>
      <Titulo titulo="Productos" descripcion="Catálogo de modalidades de préstamo y sus reglas."
        acciones={<span title="Una modalidad nueva se agrega sin modificar el núcleo del sistema."><Boton disabled>＋ Nueva modalidad</Boton></span>} />
      <div className="grid gap-6 md:grid-cols-2">
        {datos.map((m) => (
          <Tarjeta key={m.codigo} className="p-6">
            <div className="flex justify-between"><span className="rounded-xl bg-blue-50 p-3 text-andino"><Icono nombre="productos" /></span>
              {m.codigo === 'VEHICULAR' && <span className="h-fit rounded-md bg-[#FFF5DD] px-2 py-1 text-xs font-medium text-[#8A5F0A]">Nuevo</span>}</div>
            <p className="mt-5 text-xs text-suave">{m.codigo.charAt(0) + m.codigo.slice(1).toLowerCase()}</p>
            <h2 className="mt-1 text-xl font-semibold">{m.nombre}</h2>
            <p className="mt-2 text-sm text-suave">{m.descripcion}</p>
            <p className="my-5 text-3xl font-semibold text-andino">{porcentaje(m.tea, 0)} <span className="text-sm font-normal text-suave">TEA</span></p>
            <p className="text-sm">{money(m.montoMin)} a {money(m.montoMax)} · {m.plazoMin} a {m.plazoMax} meses</p>
            <p className="mt-4 text-sm text-suave">Mora: {m.reglaPenalidad}.</p>
            <p className="mt-3 text-sm text-suave">{condicion(m)}</p>
          </Tarjeta>
        ))}
      </div>
    </>
  )
}

const CANALES = [['', 'Todos'], ['CORREO', 'Correo'], ['SMS', 'SMS'], ['COBRANZAS', 'Cobranzas'], ['AUDITORIA', 'Auditoría']] as const

export function Notificaciones() {
  const [canal, setCanal] = useState('')
  const { datos, error, cargando, recargar } = useCarga(() => api.get<Notificacion[]>(`/notificaciones${consulta({ canal })}`), [canal])
  return (
    <>
      <Titulo titulo="Notificaciones" descripcion="Registro de los avisos generados por los eventos de cada préstamo." />
      <div className="mb-4 flex flex-wrap gap-2">
        {CANALES.map(([k, t]) => (
          <button key={k} aria-pressed={canal === k} onClick={() => setCanal(k)}
            className={`min-h-11 rounded-lg px-4 text-sm font-medium ${canal === k ? 'bg-andino text-white' : 'border border-slate-200 bg-white text-suave'}`}>{t}</button>
        ))}
      </div>
      <p className="mb-4 text-sm text-suave">Los correos y SMS se registran en el sistema; no se envían mensajes reales.</p>
      <Tarjeta>
        {cargando && !datos ? <Cargando /> : error ? <ErrorCarga mensaje={error} reintentar={recargar} /> : !datos?.length ? <Vacio texto="Aún no hay notificaciones." /> : (
          <ul className="divide-y divide-slate-100">
            {datos.map((n) => (
              <li key={n.id} className="flex gap-4 p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-andino"><Icono nombre="notificaciones" /></span>
                <div className="min-w-0">
                  <p className="text-sm font-medium"><a href={`#/prestamos/${n.codigo}`} className="text-andino">{n.codigo}</a> · {ETIQUETA_EVENTO[n.evento] ?? n.evento}</p>
                  <p className="mt-1.5 text-sm text-suave">{n.mensaje}</p>
                  <p className="mt-1.5 text-xs text-suave">{n.canal} → {n.destinatario} · {fecha(n.fecha)} · {fechaHora(n.creadoEn)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  )
}

export function Configuracion() {
  const aviso = useAviso()
  const actual = useCarga(() => api.get<{ fecha: string }>('/fecha-sistema'))
  const [valor, setValor] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  useEffect(() => { if (actual.datos) setValor(actual.datos.fecha) }, [actual.datos])

  async function guardarFecha() {
    setGuardando(true)
    try {
      await api.put('/fecha-sistema', { fecha: valor })
      aviso('Fecha del sistema actualizada')
      actual.recargar()
    } catch (e) {
      aviso(e instanceof ApiError ? e.message : 'No se pudo guardar.', 'error')
    } finally {
      setGuardando(false)
    }
  }

  async function cargarEjemplos() {
    try {
      const r = await api.post<{ creados: number }>('/datos-ejemplo')
      aviso(r.creados ? `${r.creados} clientes de ejemplo agregados` : 'Los clientes de ejemplo ya existían')
    } catch (e) {
      aviso(e instanceof ApiError ? e.message : 'No se pudo cargar.', 'error')
    }
    setConfirmar(false)
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Titulo titulo="Configuración" descripcion="Ajustes del sistema." />
      <Tarjeta className="space-y-5 p-6">
        <h2 className="text-lg font-semibold">Fecha del sistema</h2>
        <p className="text-sm text-suave">Todas las operaciones (desembolsos, mora y pagos) usan esta fecha. Cámbiala para simular el paso del tiempo y verificar atrasos.</p>
        <Campo etiqueta="Fecha de simulación" type="date" value={valor} onChange={(e) => setValor(e.target.value)} />
        <div className="flex flex-wrap gap-3">
          <Boton cargando={guardando} disabled={!valor || valor === actual.datos?.fecha} onClick={guardarFecha}>Guardar fecha</Boton>
          <Boton variante="secundario" onClick={() => setValor(new Date().toLocaleDateString('en-CA'))}>Usar fecha de hoy</Boton>
        </div>
      </Tarjeta>
      <Tarjeta className="p-6">
        <h2 className="mb-3 text-lg font-semibold">Datos de ejemplo</h2>
        <p className="mb-5 text-sm text-suave">Agrega 4 clientes de ejemplo con reportes de riesgo distintos (omite los DNI que ya existen). No modifica ni borra tus datos.</p>
        <Boton variante="secundario" onClick={() => setConfirmar(true)}>Cargar clientes de ejemplo</Boton>
      </Tarjeta>
      {confirmar && <Confirmacion titulo="Cargar datos de ejemplo" etiqueta="Cargar" cerrar={() => setConfirmar(false)} alConfirmar={cargarEjemplos} mensaje="Se agregarán los clientes de ejemplo que aún no estén registrados." />}
    </div>
  )
}
