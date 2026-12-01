import { useEffect, useState } from 'react'
import { Boton, Campo, Cargando, Interruptor, Tarjeta, Titulo } from '../components/ui'
import { api, ApiError, consulta } from '../lib/api'
import { money, porcentaje } from '../lib/format'
import { useAviso, useCarga } from '../lib/hooks'
import { ir } from '../lib/ruta'
import type { Cargo, Cliente, Cotizacion, Modalidad } from '../lib/types'

const PASOS = ['Cliente', 'Modalidad', 'Monto y plazo', 'Cargos']
const TITULOS = ['Selecciona un cliente', 'Elige la modalidad', 'Define tu crédito', 'Personaliza tus cargos']

function motivoNoElegible(m: Modalidad, c: Cliente): string | null {
  if (m.soloEstudiantes && !c.esEstudiante) return 'El cliente debe acreditar condición de estudiante.'
  if (c.ingresoMensual < m.ingresoMinimo) return `Ingreso mensual mínimo ${money(m.ingresoMinimo)}.`
  return null
}

export function NuevaSolicitud() {
  const aviso = useAviso()
  const [paso, setPaso] = useState(1)
  const [q, setQ] = useState('')
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [modalidad, setModalidad] = useState<Modalidad | null>(null)
  const [monto, setMonto] = useState(0)
  const [plazo, setPlazo] = useState(12)
  const [cargos, setCargos] = useState<string[]>([])
  const [cot, setCot] = useState<Cotizacion | null>(null)
  const [errorCot, setErrorCot] = useState('')
  const [enviando, setEnviando] = useState(false)

  const clientes = useCarga(() => api.get<Cliente[]>(`/clientes${consulta({ q })}`), [q])
  const modalidades = useCarga(() => api.get<Modalidad[]>('/modalidades'))
  const catalogoCargos = useCarga(() => api.get<Cargo[]>('/cargos'))

  // La cuota siempre la calcula el servidor (única fuente de verdad).
  useEffect(() => {
    if (!cliente || !modalidad || paso < 3) return
    let vigente = true
    const t = setTimeout(() => {
      api.post<Cotizacion>('/prestamos/cotizacion', { clienteId: cliente.id, modalidad: modalidad.codigo, monto, plazoMeses: plazo, cargos })
        .then((r) => { if (vigente) { setCot(r); setErrorCot('') } })
        .catch((e: unknown) => { if (vigente) { setCot(null); setErrorCot(e instanceof ApiError ? e.message : 'No se pudo calcular la cuota.') } })
    }, 250)
    return () => { vigente = false; clearTimeout(t) }
  }, [cliente, modalidad, monto, plazo, cargos, paso])

  const montoCargo = (c: Cargo) => (c.tipo === 'FIJO' ? c.valor : c.valor * monto)
  const puedeAvanzar = paso === 1 ? !!cliente : paso === 2 ? !!modalidad : !!cot && !errorCot

  async function registrar() {
    if (!cliente || !modalidad) return
    setEnviando(true)
    try {
      const r = await api.post<{ codigo: string }>('/prestamos', { clienteId: cliente.id, modalidad: modalidad.codigo, monto, plazoMeses: plazo, cargos })
      aviso(`Solicitud ${r.codigo} registrada`)
      ir(`/prestamos/${r.codigo}`)
    } catch (e) {
      setErrorCot(e instanceof ApiError ? e.message : 'No se pudo registrar la solicitud.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <Titulo titulo="Nueva solicitud" descripcion="Registra una solicitud de préstamo en cuatro pasos." />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        <Tarjeta className="p-6">
          <ol className="mb-8 flex justify-between gap-2">
            {PASOS.map((s, i) => (
              <li key={s} className={`flex flex-col items-center gap-2 text-center text-xs ${paso >= i + 1 ? 'text-andino' : 'text-suave'}`} aria-current={paso === i + 1 ? 'step' : undefined}>
                <span className={`flex h-9 w-9 items-center justify-center rounded-full ${paso >= i + 1 ? 'bg-andino text-white' : 'bg-slate-100'}`}>{i + 1}</span>{s}
              </li>
            ))}
          </ol>
          <h2 className="mb-6 text-xl font-semibold">Paso {paso} · {TITULOS[paso - 1]}</h2>

          {paso === 1 && (
            <>
              <Campo etiqueta="Buscar por DNI o nombre" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ingresa el DNI o el nombre" />
              <div className="mt-4 space-y-3">
                {clientes.cargando && !clientes.datos && <Cargando />}
                {clientes.datos?.length === 0 && <p className="py-6 text-center text-sm text-suave">No hay clientes con ese criterio. <a className="text-andino underline" href="#/clientes?nuevo=1">Registrar un cliente</a></p>}
                {clientes.datos?.map((c) => (
                  <button key={c.id} aria-pressed={cliente?.id === c.id} onClick={() => { setCliente(c); setModalidad(null); setCot(null) }}
                    className={`w-full rounded-xl border p-4 text-left ${cliente?.id === c.id ? 'border-andino bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <p className="text-sm font-semibold">{c.nombres} {c.apellidos}</p>
                    <p className="mt-1.5 text-sm text-suave">{c.dni} · Ingreso: {money(c.ingresoMensual)} · {c.esEstudiante ? 'Estudiante' : 'No estudiante'}</p>
                  </button>
                ))}
              </div>
            </>
          )}

          {paso === 2 && cliente && (
            <div className="grid gap-3 md:grid-cols-2">
              {modalidades.datos?.map((m) => {
                const motivo = motivoNoElegible(m, cliente)
                return (
                  <button key={m.codigo} disabled={!!motivo} aria-pressed={modalidad?.codigo === m.codigo}
                    onClick={() => { setModalidad(m); setMonto(m.montoMin); setPlazo(Math.min(Math.max(12, m.plazoMin), m.plazoMax)); setCot(null) }}
                    className={`min-h-40 rounded-xl border p-4 text-left disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${modalidad?.codigo === m.codigo ? 'border-andino bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <h3 className="font-semibold">{m.nombre}</h3>
                    <p className="mt-1 text-sm">TEA {porcentaje(m.tea)}</p>
                    <p className="mt-2 text-xs text-suave">{motivo ?? `${money(m.montoMin)} a ${money(m.montoMax)} · ${m.plazoMin} a ${m.plazoMax} meses`}</p>
                    {!motivo && <p className="mt-2 text-xs text-suave">{m.descripcion}</p>}
                  </button>
                )
              })}
            </div>
          )}

          {paso === 3 && modalidad && (
            <div className="space-y-6">
              <Campo etiqueta="Monto solicitado (S/)" type="number" min={modalidad.montoMin} max={modalidad.montoMax} step="100" value={monto || ''}
                onChange={(e) => setMonto(Number(e.target.value))} ayuda={`Permitido: ${money(modalidad.montoMin)} a ${money(modalidad.montoMax)}.`} />
              <input aria-label="Ajustar monto" type="range" className="w-full accent-andino" min={modalidad.montoMin} max={modalidad.montoMax}
                step={Math.max(100, Math.round((modalidad.montoMax - modalidad.montoMin) / 500 / 100) * 100)} value={monto} onChange={(e) => setMonto(Number(e.target.value))} />
              <Campo etiqueta="Plazo en meses" type="number" min={modalidad.plazoMin} max={modalidad.plazoMax} value={plazo || ''}
                onChange={(e) => setPlazo(Number(e.target.value))} ayuda={`Permitido: ${modalidad.plazoMin} a ${modalidad.plazoMax} meses.`} />
              {errorCot && <p role="alert" className="rounded-lg bg-[#FDECEC] px-4 py-3 text-sm text-[#AF3030]">{errorCot}</p>}
            </div>
          )}

          {paso === 4 && (
            <div className="space-y-4">
              {catalogoCargos.datos?.map((c) => (
                <div key={c.codigo} className="flex min-h-16 items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 text-sm">
                  <span>{c.nombre}<span className="mt-1 block text-suave">{money(montoCargo(c))} / mes</span></span>
                  <Interruptor etiqueta={c.nombre} marcado={cargos.includes(c.codigo)}
                    alCambiar={(v) => setCargos((a) => (v ? [...a, c.codigo] : a.filter((x) => x !== c.codigo)))} />
                </div>
              ))}
              {errorCot && <p role="alert" className="rounded-lg bg-[#FDECEC] px-4 py-3 text-sm text-[#AF3030]">{errorCot}</p>}
            </div>
          )}

          <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
            <Boton variante="secundario" disabled={paso === 1} onClick={() => setPaso(paso - 1)}>← Atrás</Boton>
            {paso < 4
              ? <Boton disabled={!puedeAvanzar} onClick={() => setPaso(paso + 1)}>Siguiente →</Boton>
              : <Boton disabled={!puedeAvanzar} cargando={enviando} onClick={registrar}>Registrar solicitud</Boton>}
          </div>
        </Tarjeta>

        <Tarjeta className="p-6 xl:sticky xl:top-6">
          <h2 className="font-semibold">Resumen de la solicitud</h2>
          <p className="my-5 text-sm text-suave">{cliente ? `${cliente.nombres} ${cliente.apellidos}` : 'Aún no seleccionas un cliente'}</p>
          {([
            ['Modalidad', modalidad?.nombre ?? '—'],
            ['Monto', modalidad && paso >= 3 ? money(monto) : '—'],
            ['Plazo', modalidad && paso >= 3 ? `${plazo} meses` : '—'],
            ['TEA', modalidad ? porcentaje(modalidad.tea) : '—'],
            ['Cuota base', cot ? money(cot.cuotaBase) : '—'],
            ['Cargos seleccionados', cot ? money(cot.cargosMensuales) : '—'],
          ] as const).map(([k, v]) => (
            <div key={k} className="my-4 flex justify-between gap-3 text-sm"><span className="text-suave">{k}</span><strong className="text-right font-medium">{v}</strong></div>
          ))}
          <div className="mt-5 border-t border-slate-200 pt-5">
            <p className="text-sm text-suave">Cuota mensual total</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-andino">{cot ? money(cot.cuotaTotal) : '—'}</p>
            <p className="mt-3 text-xs text-suave">{cot ? cot.descripcion : 'Cuota base + cargos seleccionados.'} Simulación referencial.</p>
          </div>
        </Tarjeta>
      </div>
    </>
  )
}
