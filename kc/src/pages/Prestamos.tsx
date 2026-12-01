import { useState } from 'react'
import { Boton, Campo, Cargando, ErrorCarga, Insignia, Selector, Tabla, Tarjeta, Titulo, Vacio } from '../components/ui'
import { api, consulta } from '../lib/api'
import { money } from '../lib/format'
import { useCarga, useSesion } from '../lib/hooks'
import { ir } from '../lib/ruta'
import type { FilaPrestamo, Modalidad } from '../lib/types'

const ESTADOS = ['SOLICITADO', 'APROBADO', 'VIGENTE', 'EN_MORA', 'CANCELADO', 'RECHAZADO']

/** Lista de préstamos; con `soloSolicitudes` muestra la bandeja de evaluación. */
export function Prestamos({ soloSolicitudes = false, q: qInicial = '', estado: estadoInicial = '' }: { soloSolicitudes?: boolean; q?: string; estado?: string }) {
  const { usuario } = useSesion()
  const [q, setQ] = useState(qInicial)
  const [estado, setEstado] = useState(estadoInicial)
  const [modalidad, setModalidad] = useState('')
  const modalidades = useCarga(() => api.get<Modalidad[]>('/modalidades'))

  const { datos, error, cargando, recargar } = useCarga(
    () => api.get<FilaPrestamo[]>(`/prestamos${consulta({ q, modalidad, estado: soloSolicitudes ? 'SOLICITADO' : estado })}`),
    [q, modalidad, estado, soloSolicitudes],
  )

  return (
    <>
      <Titulo titulo={soloSolicitudes ? 'Solicitudes' : 'Préstamos'}
        descripcion={soloSolicitudes ? 'Solicitudes pendientes de evaluación crediticia.' : 'Gestiona cada detalle, con claridad y confianza.'}
        acciones={usuario.rol === 'ASESOR' ? <Boton onClick={() => ir('/nueva-solicitud')}>＋ Nueva solicitud</Boton> : undefined} />
      <div className="mb-5 flex flex-wrap items-end gap-4">
        <Campo etiqueta="Buscar préstamo o cliente" value={q} onChange={(e) => setQ(e.target.value)} placeholder="DNI, nombre o código" className="w-full max-w-sm" />
        {!soloSolicitudes && (
          <Selector etiqueta="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos</option>{ESTADOS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </Selector>
        )}
        <Selector etiqueta="Modalidad" value={modalidad} onChange={(e) => setModalidad(e.target.value)}>
          <option value="">Todas</option>{modalidades.datos?.map((m) => <option key={m.codigo} value={m.codigo}>{m.nombre}</option>)}
        </Selector>
      </div>
      <Tarjeta>
        {cargando && !datos ? <Cargando /> : error ? <ErrorCarga mensaje={error} reintentar={recargar} /> : !datos?.length ? <Vacio texto="No se encontraron préstamos." /> : (
          <Tabla columnas={['Código', 'Cliente', 'Modalidad', 'Monto', 'Plazo', 'Cuota mensual', 'Estado', '']}>
            {datos.map((p) => (
              <tr key={p.codigo} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="px-5 py-4 font-medium text-andino">{p.codigo}</td>
                <td className="px-5">{p.clienteNombre}<div className="mt-1 text-xs text-suave">{p.dni}</div></td>
                <td className="px-5">{p.modalidadNombre}</td>
                <td className="px-5 tabular-nums">{money(p.monto)}</td>
                <td className="px-5">{p.plazoMeses} meses</td>
                <td className="px-5 tabular-nums">{money(p.cuotaTotal)}</td>
                <td className="px-5"><Insignia valor={p.estado} /></td>
                <td className="px-5"><Boton variante="texto" onClick={() => ir(`/prestamos/${p.codigo}${soloSolicitudes ? '?evaluar=1' : ''}`)}>{soloSolicitudes ? 'Evaluar' : 'Ver detalle'}</Boton></td>
              </tr>
            ))}
          </Tabla>
        )}
        {datos && datos.length > 0 && <p className="border-t border-slate-100 px-5 py-3 text-sm text-suave">{datos.length} {datos.length === 1 ? 'préstamo' : 'préstamos'}</p>}
      </Tarjeta>
    </>
  )
}
