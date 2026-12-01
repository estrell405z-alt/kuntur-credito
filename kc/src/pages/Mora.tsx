import { useState } from 'react'
import { Boton, Cargando, ErrorCarga, Tarjeta, Titulo, Vacio } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { fecha, money } from '../lib/format'
import { useAviso, useCarga } from '../lib/hooks'
import type { FilaMora } from '../lib/types'

export function Mora() {
  const aviso = useAviso()
  const { datos, error, cargando, recargar } = useCarga(() => api.get<FilaMora[]>('/mora'))
  const fechaSistema = useCarga(() => api.get<{ fecha: string }>('/fecha-sistema'))
  const [verificando, setVerificando] = useState(false)

  async function verificar() {
    setVerificando(true)
    try {
      const r = await api.post<{ marcados: string[] }>('/mora/verificar')
      aviso(r.marcados.length ? `${r.marcados.length} ${r.marcados.length === 1 ? 'préstamo marcado' : 'préstamos marcados'} EN MORA: ${r.marcados.join(', ')}` : 'No se encontraron préstamos nuevos en mora.')
      recargar()
    } catch (e) {
      aviso(e instanceof ApiError ? e.message : 'No se pudo verificar.', 'error')
    } finally {
      setVerificando(false)
    }
  }

  async function notificar(codigo: string) {
    try {
      await api.post(`/mora/${codigo}/notificar`)
      aviso(`Aviso de ${codigo} enviado al área de cobranzas`)
    } catch (e) {
      aviso(e instanceof ApiError ? e.message : 'No se pudo notificar.', 'error')
    }
  }

  return (
    <>
      <Titulo titulo="Mora y cobranzas" descripcion="Detecta cuotas vencidas y da seguimiento a los préstamos en mora." />
      <Tarjeta className="mb-6 flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-semibold">Verificación de vencimientos</h2>
          <p className="mt-2 text-sm text-suave">Fecha del sistema: {fecha(fechaSistema.datos?.fecha)}. Marca como EN MORA los préstamos vigentes con cuotas vencidas.</p>
        </div>
        <Boton cargando={verificando} onClick={verificar}>Verificar moras</Boton>
      </Tarjeta>
      <Tarjeta>
        {cargando && !datos ? <Cargando /> : error ? <ErrorCarga mensaje={error} reintentar={recargar} /> : !datos?.length ? <Vacio texto="No hay préstamos en mora." /> : (
          <ul className="divide-y divide-slate-100">
            {datos.map((m) => (
              <li key={m.codigo} className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <a href={`#/prestamos/${m.codigo}`} className="text-sm font-semibold text-andino">{m.codigo} · {m.clienteNombre}</a>
                  <p className="mt-1 text-sm text-suave">{m.diasAtraso} días de atraso · {m.cuotasVencidas} {m.cuotasVencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'} · Penalidad {money(m.penalidadAcumulada)}</p>
                </div>
                <div className="flex gap-2">
                  <Boton variante="secundario" onClick={() => notificar(m.codigo)}>Notificar a cobranzas</Boton>
                  <Boton onClick={() => { window.location.hash = `/pagos/${m.codigo}` }}>Cobrar</Boton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  )
}
