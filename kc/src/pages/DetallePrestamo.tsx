import { useEffect, useState } from 'react'
import { Boton, Campo, Cargando, Confirmacion, ErrorCarga, Insignia, Modal, Tabla, Tarjeta, Titulo, Vacio } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { ETIQUETA_EVENTO, fecha, fechaHora, money, porcentaje } from '../lib/format'
import { useAviso, useCarga, useSesion } from '../lib/hooks'
import { ir } from '../lib/ruta'
import type { DetallePrestamo as Detalle, Evaluacion } from '../lib/types'

const FLUJO = ['SOLICITADO', 'APROBADO', 'VIGENTE', 'EN_MORA', 'CANCELADO'] as const

function ModalEvaluacion({ codigo, cerrar, hecho }: { codigo: string; cerrar: () => void; hecho: () => void }) {
  const aviso = useAviso()
  const { datos: ev, error, cargando } = useCarga(() => api.get<Evaluacion>(`/prestamos/${codigo}/evaluacion`), [codigo])
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [trabajando, setTrabajando] = useState(false)
  const [errorAccion, setErrorAccion] = useState('')

  async function ejecutar(ruta: string, cuerpo: unknown, mensaje: string) {
    setTrabajando(true)
    setErrorAccion('')
    try {
      await api.post(`/prestamos/${codigo}/${ruta}`, cuerpo)
      aviso(mensaje)
      hecho()
    } catch (e) {
      setErrorAccion(e instanceof ApiError ? e.message : 'No se pudo completar la acción.')
    } finally {
      setTrabajando(false)
    }
  }

  if (rechazando) {
    return (
      <Modal titulo="Rechazar solicitud" cerrar={cerrar}>
        <div className="space-y-5">
          <Campo etiqueta="Motivo del rechazo (obligatorio)" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Explica el motivo de la decisión" />
          {ev && !ev.cumple && (
            <button className="text-left text-sm text-andino underline" onClick={() => setMotivo(`${ev.motivos.join('; ')}.`)}>Usar los motivos de la evaluación</button>
          )}
          {errorAccion && <p role="alert" className="text-sm text-[#AF3030]">{errorAccion}</p>}
          <div className="flex justify-end gap-3">
            <Boton variante="secundario" onClick={() => setRechazando(false)}>Volver</Boton>
            <Boton variante="peligro" disabled={motivo.trim().length < 5} cargando={trabajando} onClick={() => ejecutar('rechazar', { motivo }, 'Solicitud rechazada')}>Confirmar rechazo</Boton>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal titulo="Evaluación crediticia" cerrar={cerrar}>
      {cargando ? <Cargando /> : error || !ev ? <p role="alert" className="text-sm text-[#AF3030]">{error}</p> : (
        <div className="space-y-5">
          <div className="rounded-xl bg-slate-50 p-5">
            <p className="text-sm text-suave">Central de Riesgos · Reporte (sistema externo simulado)</p>
            <div className="my-4 flex items-center justify-between">
              <strong className={`text-4xl ${ev.score >= ev.scoreMinimo ? 'text-[#1F8A5B]' : 'text-[#C93B3B]'}`}>{ev.score} <span className="text-sm font-normal text-suave">/ 999</span></strong>
              <Insignia valor={['NOR', 'CPP'].includes(ev.calificacion) ? 'VIGENTE' : 'EN_MORA'} />
            </div>
            <p className="text-sm">Calificación SBS: <strong>{ev.calificacion}</strong> · Score mínimo: {ev.scoreMinimo} · Deuda vigente: {money(ev.deudaVigente)}</p>
          </div>
          <div>
            <p className="mb-2 text-sm">Cuota / ingreso: <strong>{(ev.ratioCuotaIngreso * 100).toFixed(1)} %</strong> · Máximo {ev.ratioMaximo * 100} %</p>
            <div className="h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(ev.ratioCuotaIngreso * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full ${ev.ratioCuotaIngreso <= ev.ratioMaximo ? 'bg-[#1F8A5B]' : 'bg-[#C93B3B]'}`} style={{ width: `${Math.min(100, ev.ratioCuotaIngreso * 100)}%` }} />
            </div>
            <p className="mt-2 text-xs text-suave">Cuota {money(ev.cuotaTotal)} sobre un ingreso de {money(ev.ingresoMensual)}.</p>
          </div>
          {ev.cumple
            ? <p className="rounded-lg bg-[#E8F5EE] px-4 py-3 text-sm text-[#16653F]">✓ Resultado sugerido: aprobar. Cumple todos los criterios.</p>
            : <div role="alert" className="rounded-lg bg-[#FDECEC] px-4 py-3 text-sm text-[#AF3030]">Resultado sugerido: rechazar.<ul className="mt-1 list-disc pl-5">{ev.motivos.map((m) => <li key={m}>{m}</li>)}</ul></div>}
          {errorAccion && <p role="alert" className="text-sm text-[#AF3030]">{errorAccion}</p>}
          <div className="flex justify-end gap-3">
            <Boton variante="secundario" onClick={() => setRechazando(true)}>Rechazar</Boton>
            <Boton disabled={!ev.cumple} cargando={trabajando} onClick={() => ejecutar('aprobar', {}, 'Préstamo aprobado')}>Aprobar</Boton>
          </div>
        </div>
      )}
    </Modal>
  )
}

export function DetallePrestamo({ codigo, abrirEvaluacion }: { codigo: string; abrirEvaluacion: boolean }) {
  const { usuario } = useSesion()
  const aviso = useAviso()
  const asesor = usuario.rol === 'ASESOR'
  const { datos: p, error, cargando, recargar } = useCarga(() => api.get<Detalle>(`/prestamos/${codigo}`), [codigo])
  const [modal, setModal] = useState<'' | 'evaluar' | 'desembolsar' | 'eliminar'>('')
  const [pestana, setPestana] = useState<'cronograma' | 'cargos' | 'historial'>('cronograma')
  const [trabajando, setTrabajando] = useState(false)
  const [errorAccion, setErrorAccion] = useState('')

  useEffect(() => { if (abrirEvaluacion && p?.permite.evaluar && asesor) setModal('evaluar') }, [abrirEvaluacion, p, asesor])

  if (cargando && !p) return <Cargando />
  if (error || !p) return <ErrorCarga mensaje={error || 'Préstamo no encontrado.'} reintentar={recargar} />

  async function accion(fn: () => Promise<unknown>, mensaje: string, despues?: () => void) {
    setTrabajando(true)
    setErrorAccion('')
    try {
      await fn()
      aviso(mensaje)
      setModal('')
      despues ? despues() : recargar()
    } catch (e) {
      setErrorAccion(e instanceof ApiError ? e.message : 'No se pudo completar la acción.')
    } finally {
      setTrabajando(false)
    }
  }

  const tarjetas: [string, string, string?][] = [
    ['Monto del préstamo', money(p.monto)],
    ['Plazo / TEA', `${p.plazoMeses} meses / ${porcentaje(p.tea)}`],
    ['Cuota mensual', money(p.cuotaTotal), p.descripcionCuota],
    ['Cuotas pagadas', `${p.cuotasPagadas}/${p.plazoMeses}`],
    ['Saldo capital', money(p.saldoCapital)],
    ['Penalidades', money(p.penalidadAcumulada), p.penalidadAcumulada > 0 ? 'Por cuotas vencidas a la fecha del sistema' : undefined],
  ]
  const alcanzado = (e: string) => {
    const i = FLUJO.indexOf(p.estado as (typeof FLUJO)[number])
    return e === p.estado || (i > FLUJO.indexOf(e as (typeof FLUJO)[number]) && i >= 0)
  }

  return (
    <>
      <Titulo titulo={`Préstamo ${p.codigo}`} descripcion={`${p.cliente.dni} · ${p.cliente.nombre} · ${p.modalidad.nombre}`}
        acciones={<Boton variante="secundario" onClick={() => ir('/prestamos')}>← Volver</Boton>} />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Insignia valor={p.estado} />
        {asesor && p.permite.evaluar && <Boton onClick={() => setModal('evaluar')}>Evaluar solicitud</Boton>}
        {asesor && p.permite.desembolsar && <Boton onClick={() => { setErrorAccion(''); setModal('desembolsar') }}>Desembolsar</Boton>}
        <span title={p.permite.pagar ? undefined : `No se puede pagar cuotas de un préstamo en estado ${p.estado}.`}>
          <Boton disabled={!p.permite.pagar} onClick={() => ir(`/pagos/${p.codigo}`)}>Registrar pago</Boton>
        </span>
        {asesor && (
          <span title={p.permite.eliminar ? undefined : 'Solo se pueden eliminar solicitudes o préstamos rechazados.'}>
            <Boton variante="secundario" disabled={!p.permite.eliminar} onClick={() => { setErrorAccion(''); setModal('eliminar') }}>Eliminar</Boton>
          </span>
        )}
      </div>

      {p.estado === 'RECHAZADO' && p.motivoRechazo && (
        <p role="note" className="mb-6 rounded-lg bg-[#F8E9E3] px-4 py-3 text-sm text-terracota"><strong>Motivo del rechazo:</strong> {p.motivoRechazo}</p>
      )}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {tarjetas.map(([k, v, nota]) => (
          <Tarjeta key={k} className="p-5"><p className="text-sm text-suave">{k}</p><p className="mt-3 text-2xl font-semibold tabular-nums">{v}</p>{nota && <p className="mt-1 text-xs text-suave">{nota}</p>}</Tarjeta>
        ))}
      </div>

      <Tarjeta className="mb-6 p-5">
        <ol className="flex flex-wrap justify-between gap-4">
          {FLUJO.filter((e) => e !== 'CANCELADO' || p.estado === 'CANCELADO').filter((e) => e !== 'EN_MORA' || p.estado === 'EN_MORA' || p.estado !== 'CANCELADO').map((e) => (
            <li key={e} className={alcanzado(e) ? '' : 'opacity-40'}>
              <Insignia valor={e} />
              <p className="mt-2 text-xs text-suave">{p.estado === e ? '● Estado actual' : alcanzado(e) ? '✓ Completado' : '—'}</p>
              <p className="mt-1 text-xs text-suave">{e === 'APROBADO' ? fecha(p.fechaAprobacion) : e === 'VIGENTE' ? fecha(p.fechaDesembolso) : ''}</p>
            </li>
          ))}
        </ol>
      </Tarjeta>

      <Tarjeta>
        <div className="flex overflow-x-auto border-b border-slate-200 px-5" role="tablist">
          {([['cronograma', 'Cronograma'], ['cargos', 'Cargos y penalidades'], ['historial', 'Historial de eventos']] as const).map(([k, t]) => (
            <button key={k} role="tab" aria-selected={pestana === k} onClick={() => setPestana(k)}
              className={`min-h-14 whitespace-nowrap border-b-2 px-5 text-sm ${pestana === k ? 'border-andino font-semibold text-andino' : 'border-transparent text-suave'}`}>{t}</button>
          ))}
        </div>
        {pestana === 'cronograma' && (p.cuotas.length === 0
          ? <Vacio texto="El cronograma se generará al desembolsar el préstamo." />
          : <Tabla columnas={['N.°', 'Vencimiento', 'Amortización', 'Interés', 'Cargos', 'Cuota', 'Saldo', 'Situación']}>
            {p.cuotas.map((c) => (
              <tr key={c.numero} className={`border-t border-slate-100 ${c.situacion === 'VENCIDA' ? 'bg-red-50' : ''}`}>
                <td className="px-5 py-3.5">{c.numero}</td><td className="px-5">{fecha(c.vencimiento)}</td>
                <td className="px-5 tabular-nums">{money(c.amortizacion)}</td><td className="px-5 tabular-nums">{money(c.interes)}</td>
                <td className="px-5 tabular-nums">{money(c.cargos)}</td><td className="px-5 font-medium tabular-nums">{money(c.cuotaTotal)}</td>
                <td className="px-5 tabular-nums">{money(c.saldo)}</td><td className="px-5"><Insignia valor={c.situacion} /></td>
              </tr>
            ))}
          </Tabla>)}
        {pestana === 'cargos' && (
          <div className="space-y-3 p-6 text-sm">
            <p><strong>Cuota base:</strong> {money(p.cuotaBase)}</p>
            {p.cargos.length === 0 ? <p className="text-suave">Sin cargos adicionales.</p> : p.cargos.map((c) => <p key={c.codigo}><strong>{c.nombre}:</strong> {money(c.montoMensual)} mensuales</p>)}
            <p><strong>Penalización por mora:</strong> {p.modalidad.reglaPenalidad}.</p>
            <p><strong>Penalidad acumulada hoy:</strong> {money(p.penalidadAcumulada)}</p>
          </div>
        )}
        {pestana === 'historial' && (p.eventos.length === 0 ? <Vacio texto="Sin eventos registrados." /> : (
          <ul className="divide-y divide-slate-100">
            {p.eventos.map((e, i) => (
              <li key={i} className="p-5 text-sm">
                <p className="font-medium">{ETIQUETA_EVENTO[e.tipo] ?? e.tipo} <span className="font-normal text-suave">· {fecha(e.fecha)}</span></p>
                <p className="mt-1 text-suave">{e.detalle}</p>
                <p className="mt-1 text-xs text-suave">{e.usuario ?? 'Sistema'} · {fechaHora(e.creadoEn)}</p>
              </li>
            ))}
          </ul>
        ))}
      </Tarjeta>

      {modal === 'evaluar' && <ModalEvaluacion codigo={p.codigo} cerrar={() => setModal('')} hecho={() => { setModal(''); recargar() }} />}
      {modal === 'desembolsar' && (
        <Confirmacion titulo="Desembolsar préstamo" etiqueta="Confirmar desembolso" cargando={trabajando} error={errorAccion} cerrar={() => setModal('')}
          alConfirmar={() => accion(() => api.post(`/prestamos/${p.codigo}/desembolsar`), 'Préstamo desembolsado: cronograma generado')}
          mensaje={<>Se desembolsarán <strong>{money(p.monto)}</strong> a {p.cliente.nombre}. El préstamo pasará a VIGENTE y se generará su cronograma de {p.plazoMeses} cuotas.</>} />
      )}
      {modal === 'eliminar' && (
        <Confirmacion titulo="Eliminar préstamo" peligro etiqueta="Sí, eliminar" cargando={trabajando} error={errorAccion} cerrar={() => setModal('')}
          alConfirmar={() => accion(() => api.delete(`/prestamos/${p.codigo}`), 'Registro eliminado', () => ir('/prestamos'))}
          mensaje={<>Se eliminará el préstamo <strong>{p.codigo}</strong>. Esta acción no se puede deshacer (el registro de auditoría se conserva).</>} />
      )}
    </>
  )
}
