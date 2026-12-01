import { Boton, Cargando, ErrorCarga, Icono, Tabla, Tarjeta, Titulo, type NombreIcono } from '../components/ui'
import { api } from '../lib/api'
import { ETIQUETA_EVENTO, fecha, fechaHora, fechaLarga, money, primerNombre } from '../lib/format'
import { useCarga, useSesion } from '../lib/hooks'
import { ir } from '../lib/ruta'
import type { Panel as DatosPanel } from '../lib/types'

const COLORES_ESTADO: Record<string, string> = {
  VIGENTE: '#1F8A5B', APROBADO: '#1E4E8C', SOLICITADO: '#D9A441', EN_MORA: '#C76148', CANCELADO: '#8793A6', RECHAZADO: '#B5532F',
}
const NOMBRE_ESTADO: Record<string, string> = {
  VIGENTE: 'Vigentes', APROBADO: 'Aprobados', SOLICITADO: 'Solicitados', EN_MORA: 'En mora', CANCELADO: 'Cancelados', RECHAZADO: 'Rechazados',
}
const COLORES_MODALIDAD = ['#D9A441', '#1E4E8C', '#7999BD', '#A7BACF']

export function Panel() {
  const { usuario } = useSesion()
  const { datos, error, cargando, recargar } = useCarga(() => api.get<DatosPanel>('/panel'))
  if (cargando && !datos) return <Cargando />
  if (error || !datos) return <ErrorCarga mensaje={error} reintentar={recargar} />
  const asesor = usuario.rol === 'ASESOR'

  const kpis: { etiqueta: string; valor: string | number; nota: string; icono: NombreIcono; color: string; ruta: string }[] = [
    { etiqueta: 'Préstamos vigentes', valor: datos.kpis.vigentes, nota: 'Cartera activa y al día', icono: 'prestamos', color: 'bg-blue-50 text-andino', ruta: '/prestamos?estado=VIGENTE' },
    { etiqueta: 'Solicitudes pendientes', valor: datos.kpis.pendientes, nota: 'Pendientes de evaluación', icono: 'solicitudes', color: 'bg-amber-50 text-[#996B12]', ruta: asesor ? '/solicitudes' : '/prestamos?estado=SOLICITADO' },
    { etiqueta: 'Préstamos en mora', valor: datos.kpis.enMora, nota: 'Requieren seguimiento', icono: 'mora', color: 'bg-red-50 text-terracota', ruta: asesor ? '/mora' : '/prestamos?estado=EN_MORA' },
    { etiqueta: 'Cartera desembolsada', valor: money(datos.kpis.cartera), nota: 'Total de créditos activos', icono: 'pagos', color: 'bg-emerald-50 text-[#1F8A5B]', ruta: '/prestamos' },
  ]
  const totalPrestamos = datos.porEstado.reduce((s, e) => s + e.total, 0)
  const maxModalidad = Math.max(1, ...datos.porModalidad.map((m) => m.total))

  let acumulado = 0
  const segmentos = datos.porEstado.filter((e) => e.total > 0).map((e) => {
    const desde = (acumulado / totalPrestamos) * 100
    acumulado += e.total
    return `${COLORES_ESTADO[e.estado]} ${desde}% ${(acumulado / totalPrestamos) * 100}%`
  })

  return (
    <>
      <Titulo titulo={`Hola, ${primerNombre(usuario.nombre)}`} descripcion="Este es el resumen de tu cartera de créditos."
        acciones={<span className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm capitalize text-suave"><Icono nombre="calendario" />{fechaLarga(datos.fechaSistema)}</span>} />

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <button key={k.etiqueta} onClick={() => ir(k.ruta)} className="min-w-0 rounded-xl border border-[#E5EAF0] bg-white p-5 text-left transition-shadow hover:shadow-md">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-suave">{k.etiqueta}</span>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${k.color}`}><Icono nombre={k.icono} /></span>
            </div>
            <div className={`mb-3 mt-3 font-semibold tabular-nums tracking-tight ${typeof k.valor === 'string' ? 'text-[25px]' : 'text-[32px]'}`}>{k.valor}</div>
            <p className="text-xs text-suave">{k.nota}</p>
          </button>
        ))}
      </div>

      <div className="mb-6 grid gap-5 xl:grid-cols-[1.48fr_1fr]">
        <Tarjeta className="min-w-0 p-5">
          <h2 className="font-semibold">Préstamos por modalidad</h2>
          <p className="mt-1 text-xs text-suave">Distribución de créditos por tipo de producto</p>
          <div className="mt-6 flex h-[190px] items-end justify-around gap-4 border-b border-slate-200 pb-7">
            {datos.porModalidad.map((m, i) => (
              <div key={m.codigo} className="relative flex h-full w-[20%] flex-col items-center justify-end">
                <span className="mb-1 text-xs font-semibold text-[#34445C]">{m.total}</span>
                <div className="w-full max-w-14 rounded-t-md" style={{ height: `${(m.total / maxModalidad) * 140}px`, minHeight: m.total ? 4 : 0, background: COLORES_MODALIDAD[i % 4] }} />
                <span className="absolute -bottom-6 whitespace-nowrap text-xs text-suave">{m.nombre.replace('Kuntur ', '')}</span>
              </div>
            ))}
          </div>
        </Tarjeta>

        <Tarjeta className="p-5">
          <h2 className="font-semibold">Préstamos por estado</h2>
          <p className="mt-1 text-xs text-suave">Una mirada a tu portafolio</p>
          <div className="mt-6 flex flex-wrap items-center justify-around gap-5">
            <div className="relative h-40 w-40 rounded-full" role="img" aria-label={`${totalPrestamos} préstamos en total`}
              style={{ background: totalPrestamos ? `conic-gradient(${segmentos.join(',')})` : '#EEF1F6' }}>
              <div className="absolute inset-6 flex flex-col items-center justify-center rounded-full bg-white">
                <strong className="text-3xl font-semibold">{totalPrestamos}</strong><span className="text-xs text-suave">préstamos</span>
              </div>
            </div>
            <ul className="min-w-36 space-y-2.5">
              {datos.porEstado.map((e) => (
                <li key={e.estado} className="flex items-center gap-2 text-xs">
                  <span className="h-2 w-2 rounded-full" style={{ background: COLORES_ESTADO[e.estado] }} />
                  <span className="flex-1 text-suave">{NOMBRE_ESTADO[e.estado]}</span><strong className="ml-4">{e.total}</strong>
                </li>
              ))}
            </ul>
          </div>
        </Tarjeta>
      </div>

      <div className="mb-6 grid items-start gap-5 xl:grid-cols-[1.48fr_1fr]">
        <Tarjeta className="min-w-0 overflow-hidden">
          <div className="flex items-center justify-between p-5">
            <div><h2 className="font-semibold">Cuotas por vencer</h2><p className="mt-1 text-xs text-suave">Próximos 7 días y cuotas ya vencidas</p></div>
            <Boton variante="texto" onClick={() => ir('/pagos')}>Ir a pagos</Boton>
          </div>
          {datos.cuotasPorVencer.length === 0
            ? <p className="px-5 pb-8 text-center text-sm text-suave">No hay cuotas por vencer en los próximos 7 días.</p>
            : <Tabla columnas={['Préstamo / cliente', 'Vencimiento', 'Cuota', '']}>
              {datos.cuotasPorVencer.map((c) => (
                <tr key={c.codigo} className="border-b border-slate-100 last:border-0">
                  <td className="px-5 py-3"><a href={`#/prestamos/${c.codigo}`} className="font-medium text-andino">{c.codigo}</a><div className="mt-1 text-xs text-suave">{c.clienteNombre}</div></td>
                  <td className="px-5 text-xs">{fecha(c.vencimiento)}{c.vencida ? <span className="ml-2 rounded bg-[#FDECEC] px-1.5 py-0.5 text-[#AF3030]">Vencida</span> : null}</td>
                  <td className="px-5 font-medium tabular-nums">{money(c.cuotaTotal)}</td>
                  <td className="pr-5"><Boton variante="texto" onClick={() => ir(`/pagos/${c.codigo}`)}>Cobrar</Boton></td>
                </tr>
              ))}
            </Tabla>}
        </Tarjeta>

        <Tarjeta className="p-5">
          <h2 className="mb-5 font-semibold">Actividad reciente</h2>
          {datos.actividad.length === 0 && <p className="py-6 text-center text-sm text-suave">Aún no hay actividad registrada.</p>}
          <ul className="space-y-5">
            {datos.actividad.map((a, i) => (
              <li key={i} className="flex gap-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${a.tipo === 'EN_MORA' ? 'bg-red-50 text-terracota' : 'bg-blue-50 text-andino'}`}>{a.tipo === 'EN_MORA' ? '!' : '✓'}</span>
                <div className="min-w-0">
                  <p className="text-xs font-medium">{a.codigo} · {ETIQUETA_EVENTO[a.tipo] ?? a.tipo}</p>
                  <p className="mt-1 truncate text-xs text-suave" title={a.detalle}>{a.detalle}</p>
                  <p className="mt-1 text-xs text-suave">{fechaHora(a.creadoEn)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>

      <Tarjeta className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div><h2 className="text-sm font-semibold">¿Qué haremos hoy?</h2><p className="mt-1 text-xs text-suave">Todo lo que necesitas, a un clic.</p></div>
        <div className="flex flex-wrap gap-3">
          {asesor && <>
            <Boton variante="secundario" onClick={() => ir('/clientes?nuevo=1')}><Icono nombre="clientes" />Nuevo cliente</Boton>
            <Boton variante="secundario" onClick={() => ir('/nueva-solicitud')}><Icono nombre="solicitudes" />Nueva solicitud</Boton>
          </>}
          <Boton onClick={() => ir('/pagos')}><Icono nombre="pagos" />Registrar pago</Boton>
        </div>
      </Tarjeta>
    </>
  )
}

