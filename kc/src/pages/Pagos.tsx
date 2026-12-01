import { useState } from 'react'
import { Boton, Campo, Cargando, Confirmacion, ErrorCarga, Insignia, Tarjeta, Titulo } from '../components/ui'
import { api, ApiError, consulta } from '../lib/api'
import { fecha, money } from '../lib/format'
import { useAviso, useCarga } from '../lib/hooks'
import { ir } from '../lib/ruta'
import type { Comprobante, FilaPrestamo, VistaPago } from '../lib/types'

function Buscador({ alElegir }: { alElegir: (codigo: string) => void }) {
  const [q, setQ] = useState('')
  const { datos, cargando } = useCarga(() => api.get<FilaPrestamo[]>(`/prestamos${consulta({ q })}`), [q])
  const cobrables = datos?.filter((p) => p.estado === 'VIGENTE' || p.estado === 'EN_MORA') ?? []
  return (
    <Tarjeta className="mb-5 p-6">
      <h2 className="mb-5 text-lg font-semibold">Buscar préstamo</h2>
      <Campo etiqueta="DNI, nombre o código de préstamo" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej. PR-0001" />
      <div className="mt-4 space-y-2">
        {cargando && !datos && <Cargando />}
        {datos && cobrables.length === 0 && <p className="py-4 text-center text-sm text-suave">No hay préstamos vigentes o en mora con ese criterio.</p>}
        {cobrables.map((p) => (
          <button key={p.codigo} onClick={() => alElegir(p.codigo)} className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-left text-sm hover:bg-slate-50">
            <span><strong className="text-andino">{p.codigo}</strong> · {p.clienteNombre}<span className="block text-xs text-suave">{p.dni} · cuota {money(p.cuotaTotal)}</span></span>
            <Insignia valor={p.estado} />
          </button>
        ))}
      </div>
    </Tarjeta>
  )
}

function Fila({ k, v, fuerte }: { k: string; v: string; fuerte?: boolean }) {
  return <div className="flex justify-between gap-4 border-b border-slate-100 py-3.5 text-sm"><span className="text-suave">{k}</span><strong className={fuerte ? 'text-base' : 'font-medium'}>{v}</strong></div>
}

export function Pagos({ codigo }: { codigo?: string }) {
  const aviso = useAviso()
  const vista = useCarga(() => (codigo ? api.get<VistaPago>(`/prestamos/${codigo}/pago`) : Promise.resolve(null)), [codigo])
  const [confirmar, setConfirmar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [errorPago, setErrorPago] = useState('')
  const [comprobante, setComprobante] = useState<Comprobante | null>(null)

  async function pagar() {
    if (!codigo) return
    setEnviando(true)
    setErrorPago('')
    try {
      const r = await api.post<Comprobante>(`/prestamos/${codigo}/pagos`)
      setComprobante(r)
      setConfirmar(false)
      aviso('Pago registrado correctamente')
      vista.recargar()
    } catch (e) {
      setErrorPago(e instanceof ApiError ? e.message : 'No se pudo registrar el pago.')
    } finally {
      setEnviando(false)
    }
  }

  const v = vista.datos
  return (
    <div className="mx-auto max-w-3xl">
      <Titulo titulo="Pagos" descripcion="Registra el pago de la siguiente cuota pendiente." />
      <Buscador alElegir={(c) => { setComprobante(null); ir(`/pagos/${c}`) }} />

      {codigo && vista.cargando && !v && <Cargando />}
      {codigo && vista.error && <ErrorCarga mensaje={vista.error} reintentar={vista.recargar} />}

      {comprobante && (
        <Tarjeta className="area-impresion mb-5 p-6">
          <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-semibold">✓ Comprobante de pago</h2><Insignia valor={comprobante.estadoPrestamo} /></div>
          <p className="my-4 text-sm text-suave">Financiera Kuntur S.A. · {comprobante.codigo} · {comprobante.clienteNombre} ({comprobante.dni})</p>
          <Fila k="Cuota pagada" v={`${comprobante.numeroCuota} de ${comprobante.totalCuotas}`} />
          <Fila k="Vencimiento" v={fecha(comprobante.vencimiento)} />
          <Fila k="Fecha de pago" v={fecha(comprobante.fechaPago)} />
          <Fila k="Monto de la cuota" v={money(comprobante.montoCuota)} />
          <Fila k={`Penalización (${comprobante.diasAtraso} días de atraso)`} v={money(comprobante.penalidad)} />
          <Fila k="Total pagado" v={money(comprobante.total)} fuerte />
          <p className="mt-4 text-xs text-suave">Registrado por {comprobante.registradoPor}</p>
          <div className="no-imprimir mt-5 flex gap-3">
            <Boton onClick={() => window.print()}>Imprimir comprobante</Boton>
            {v?.puedePagar && <Boton variante="secundario" onClick={() => setComprobante(null)}>Cobrar siguiente cuota</Boton>}
          </div>
        </Tarjeta>
      )}

      {v && !comprobante && (
        <Tarjeta className="p-6">
          <div className="flex justify-between gap-2"><h2 className="text-xl font-semibold">Siguiente cuota pendiente</h2><Insignia valor={v.estado} /></div>
          <p className="my-4 text-sm text-suave">{v.codigo} · {v.clienteNombre} · Fecha del sistema: {fecha(v.fechaSistema)}</p>
          {v.proxima ? (
            <>
              <Fila k="N.° de cuota" v={`${v.proxima.numero} de ${v.plazoMeses}`} />
              <Fila k="Vencimiento" v={fecha(v.proxima.vencimiento)} />
              <Fila k="Monto de la cuota" v={money(v.proxima.montoCuota)} />
              <Fila k="Días de atraso" v={`${v.proxima.diasAtraso} días`} />
              <Fila k="Penalización" v={money(v.proxima.penalidad)} />
              <p className="mt-4 rounded-lg bg-blue-50 p-4 text-sm text-andino">Regla de penalización: {v.reglaPenalidad}.</p>
              <div className="my-6 flex items-center justify-between"><span>Total a pagar</span><strong className="text-2xl tabular-nums">{money(v.proxima.total)}</strong></div>
            </>
          ) : null}
          {v.motivo && <p role="alert" className="mb-4 text-sm text-[#AF3030]">{v.motivo}</p>}
          <Boton disabled={!v.puedePagar} onClick={() => { setErrorPago(''); setConfirmar(true) }}>Registrar pago</Boton>
        </Tarjeta>
      )}

      {confirmar && v?.proxima && (
        <Confirmacion titulo="Confirmar pago" etiqueta="Confirmar pago" cargando={enviando} error={errorPago} cerrar={() => setConfirmar(false)} alConfirmar={pagar}
          mensaje={<><p>¿Confirmas el pago de la cuota {v.proxima.numero} de {v.codigo}?</p><p className="mt-3 text-3xl font-semibold tabular-nums">{money(v.proxima.total)}</p></>} />
      )}
    </div>
  )
}
