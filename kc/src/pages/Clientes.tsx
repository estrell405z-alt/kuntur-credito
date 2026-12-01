import { useEffect, useState, type FormEvent } from 'react'
import { Boton, Campo, Cargando, Confirmacion, ErrorCarga, Insignia, Interruptor, Modal, Selector, Tabla, Tarjeta, Titulo, Vacio } from '../components/ui'
import { api, ApiError, consulta } from '../lib/api'
import { money } from '../lib/format'
import { useAviso, useCarga } from '../lib/hooks'
import { ir } from '../lib/ruta'
import type { Cliente, DatosCliente } from '../lib/types'

const VACIO: DatosCliente = { dni: '', nombres: '', apellidos: '', correo: '', celular: '', ingresoMensual: 0, esEstudiante: false }

function validar(f: DatosCliente): Partial<Record<keyof DatosCliente, string>> {
  const e: Partial<Record<keyof DatosCliente, string>> = {}
  if (!/^\d{8}$/.test(f.dni)) e.dni = 'El DNI debe tener exactamente 8 dígitos.'
  if (f.nombres.trim().length < 2) e.nombres = 'Ingresa los nombres.'
  if (f.apellidos.trim().length < 2) e.apellidos = 'Ingresa los apellidos.'
  if (!/^\S+@\S+\.\S+$/.test(f.correo)) e.correo = 'Ingresa un correo válido.'
  if (!/^9\d{8}$/.test(f.celular)) e.celular = 'Debe tener 9 dígitos y empezar con 9.'
  if (!(f.ingresoMensual > 0)) e.ingresoMensual = 'El ingreso debe ser mayor que cero.'
  return e
}

function FormularioCliente({ cliente, cerrar, guardado }: { cliente: Cliente | null; cerrar: () => void; guardado: () => void }) {
  const aviso = useAviso()
  const [f, setF] = useState<DatosCliente>(cliente ? { ...cliente } : VACIO)
  const [tocado, setTocado] = useState(false)
  const [errorApi, setErrorApi] = useState('')
  const [guardando, setGuardando] = useState(false)
  const errores = validar(f)
  const mostrar = (k: keyof DatosCliente) => (tocado || f[k] !== VACIO[k] ? errores[k] : undefined)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setTocado(true)
    if (Object.keys(errores).length) return
    setGuardando(true)
    setErrorApi('')
    try {
      const cuerpo = { dni: f.dni, nombres: f.nombres, apellidos: f.apellidos, correo: f.correo, celular: f.celular, ingresoMensual: f.ingresoMensual, esEstudiante: f.esEstudiante }
      if (cliente) await api.put(`/clientes/${cliente.id}`, cuerpo)
      else await api.post('/clientes', cuerpo)
      aviso('Cliente guardado correctamente')
      guardado()
    } catch (err) {
      setErrorApi(err instanceof ApiError ? err.message : 'No se pudo guardar.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={cliente ? 'Editar cliente' : 'Registrar cliente'} cerrar={cerrar}>
      <form onSubmit={enviar} className="space-y-4" noValidate>
        <Campo etiqueta="DNI" inputMode="numeric" maxLength={8} value={f.dni} error={mostrar('dni')}
          onChange={(e) => setF({ ...f, dni: e.target.value.replace(/\D/g, '') })} />
        <div className="grid gap-4 md:grid-cols-2">
          <Campo etiqueta="Nombres" value={f.nombres} error={mostrar('nombres')} onChange={(e) => setF({ ...f, nombres: e.target.value })} />
          <Campo etiqueta="Apellidos" value={f.apellidos} error={mostrar('apellidos')} onChange={(e) => setF({ ...f, apellidos: e.target.value })} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Campo etiqueta="Correo electrónico" type="email" value={f.correo} error={mostrar('correo')} onChange={(e) => setF({ ...f, correo: e.target.value })} />
          <Campo etiqueta="Celular" inputMode="numeric" maxLength={9} value={f.celular} error={mostrar('celular')}
            onChange={(e) => setF({ ...f, celular: e.target.value.replace(/\D/g, '') })} />
        </div>
        <Campo etiqueta="Ingreso mensual (S/)" type="number" min={0} step="0.01" value={f.ingresoMensual || ''} error={mostrar('ingresoMensual')}
          onChange={(e) => setF({ ...f, ingresoMensual: Number(e.target.value) })} />
        <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 text-sm">
          <span>Acredita condición de estudiante</span>
          <Interruptor etiqueta="Acredita condición de estudiante" marcado={f.esEstudiante} alCambiar={(v) => setF({ ...f, esEstudiante: v })} />
        </div>
        {errorApi && <p role="alert" className="text-sm text-[#AF3030]">{errorApi}</p>}
        <Boton type="submit" cargando={guardando} className="w-full">Guardar cliente</Boton>
      </form>
    </Modal>
  )
}

export function Clientes({ nuevo }: { nuevo: boolean }) {
  const aviso = useAviso()
  const [q, setQ] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [edicion, setEdicion] = useState<Cliente | 'nuevo' | null>(nuevo ? 'nuevo' : null)
  const [borrar, setBorrar] = useState<Cliente | null>(null)
  const [errorBorrar, setErrorBorrar] = useState('')
  const [borrando, setBorrando] = useState(false)

  const { datos, error, cargando, recargar } = useCarga(
    () => api.get<Cliente[]>(`/clientes${consulta({ q, estudiante: filtro === 'todos' ? undefined : String(filtro === 'estudiantes') })}`),
    [q, filtro],
  )
  useEffect(() => { if (nuevo) setEdicion('nuevo') }, [nuevo])

  async function eliminar() {
    if (!borrar) return
    setBorrando(true)
    setErrorBorrar('')
    try {
      await api.delete(`/clientes/${borrar.id}`)
      aviso('Cliente eliminado')
      setBorrar(null)
      recargar()
    } catch (err) {
      setErrorBorrar(err instanceof ApiError ? err.message : 'No se pudo eliminar.')
    } finally {
      setBorrando(false)
    }
  }

  return (
    <>
      <Titulo titulo="Clientes" descripcion="Conoce a quienes confían en nosotros y gestiona su información."
        acciones={<Boton onClick={() => setEdicion('nuevo')}>＋ Nuevo cliente</Boton>} />
      <div className="mb-5 flex flex-wrap items-end gap-4">
        <Campo etiqueta="Buscar por DNI o nombre" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente…" className="w-full max-w-sm" />
        <Selector etiqueta="Condición" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="todos">Todos</option><option value="estudiantes">Estudiantes</option><option value="no">No estudiantes</option>
        </Selector>
      </div>
      <Tarjeta>
        {cargando && !datos ? <Cargando /> : error ? <ErrorCarga mensaje={error} reintentar={recargar} /> : !datos?.length ? <Vacio texto="No se encontraron clientes." /> : (
          <Tabla columnas={['Cliente / DNI', 'Contacto', 'Ingreso mensual', 'Estudiante', 'Préstamos', 'Acciones']}>
            {datos.map((c) => (
              <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="px-5 py-4 font-medium">{c.nombres} {c.apellidos}<div className="mt-1 text-xs font-normal text-suave">{c.dni}</div></td>
                <td className="px-5">{c.correo}<div className="mt-1 text-xs text-suave">{c.celular}</div></td>
                <td className="px-5 tabular-nums">{money(c.ingresoMensual)}</td>
                <td className="px-5"><Insignia valor={c.esEstudiante ? 'Sí' : 'No'} /></td>
                <td className="px-5"><a href={`#/prestamos?q=${c.dni}`} className="text-andino">{c.prestamos}</a></td>
                <td className="px-5">
                  <Boton variante="texto" onClick={() => setEdicion(c)}>Editar</Boton>
                  <Boton variante="texto" className="text-[#AF3030]" onClick={() => { setErrorBorrar(''); setBorrar(c) }}>Eliminar</Boton>
                </td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>

      {edicion && (
        <FormularioCliente cliente={edicion === 'nuevo' ? null : edicion} cerrar={() => { setEdicion(null); if (nuevo) ir('/clientes') }}
          guardado={() => { setEdicion(null); if (nuevo) ir('/clientes'); recargar() }} />
      )}
      {borrar && (
        <Confirmacion titulo="Eliminar cliente" peligro etiqueta="Sí, eliminar" cargando={borrando} error={errorBorrar} cerrar={() => setBorrar(null)} alConfirmar={eliminar}
          mensaje={<>¿Eliminar a <strong>{borrar.nombres} {borrar.apellidos}</strong>? Solo es posible si no tiene préstamos registrados.</>} />
      )}
    </>
  )
}
