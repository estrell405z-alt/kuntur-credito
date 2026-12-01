import { useCallback, useEffect, useState } from 'react'
import { Layout } from './components/Layout'
import { Cargando, Titulo } from './components/ui'
import { api } from './lib/api'
import { AvisosProvider, SesionProvider, useSesion } from './lib/hooks'
import { analizarRuta, useRuta } from './lib/ruta'
import type { Usuario } from './lib/types'
import { Clientes } from './pages/Clientes'
import { DetallePrestamo } from './pages/DetallePrestamo'
import { Login } from './pages/Login'
import { Mora } from './pages/Mora'
import { NuevaSolicitud } from './pages/NuevaSolicitud'
import { Configuracion, Notificaciones, Productos } from './pages/Otras'
import { Pagos } from './pages/Pagos'
import { Panel } from './pages/Panel'
import { Prestamos } from './pages/Prestamos'

const SOLO_ASESOR = ['/clientes', '/solicitudes', '/nueva-solicitud', '/mora', '/productos', '/notificaciones', '/configuracion']

function Contenido({ ruta }: { ruta: string }) {
  const { usuario } = useSesion()
  const { camino, params } = analizarRuta(ruta)
  const [, base, parametro] = camino.split('/')
  const raiz = `/${base ?? ''}`

  if (usuario.rol === 'CAJERO' && SOLO_ASESOR.includes(raiz)) {
    return <Titulo titulo="Sin permiso" descripcion="Tu rol (Cajero) no tiene acceso a esta sección." />
  }
  switch (raiz) {
    case '/': return <Panel />
    case '/clientes': return <Clientes nuevo={params.get('nuevo') === '1'} />
    case '/solicitudes': return <Prestamos soloSolicitudes />
    case '/prestamos':
      return parametro
        ? <DetallePrestamo key={parametro} codigo={parametro} abrirEvaluacion={params.get('evaluar') === '1'} />
        : <Prestamos key={ruta} q={params.get('q') ?? ''} estado={params.get('estado') ?? ''} />
    case '/nueva-solicitud': return <NuevaSolicitud />
    case '/pagos': return <Pagos key={parametro ?? 'buscar'} codigo={parametro} />
    case '/mora': return <Mora />
    case '/productos': return <Productos />
    case '/notificaciones': return <Notificaciones />
    case '/configuracion': return <Configuracion />
    default: return <Titulo titulo="Página no encontrada" descripcion="La dirección que buscas no existe." />
  }
}

function Aplicacion() {
  const ruta = useRuta()
  const [fechaSistema, setFechaSistema] = useState<string | null>(null)
  useEffect(() => { api.get<{ fecha: string }>('/fecha-sistema').then((r) => setFechaSistema(r.fecha)).catch(() => {}) }, [ruta])
  return <Layout ruta={analizarRuta(ruta).camino} fechaSistema={fechaSistema}><Contenido ruta={ruta} /></Layout>
}

export default function App() {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined)

  useEffect(() => {
    api.get<{ usuario: Usuario }>('/auth/me').then((r) => setUsuario(r.usuario)).catch(() => setUsuario(null))
    const expirada = () => setUsuario(null)
    window.addEventListener('kc:sesion-expirada', expirada)
    return () => window.removeEventListener('kc:sesion-expirada', expirada)
  }, [])
  const alSalir = useCallback(() => { setUsuario(null); window.location.hash = '/' }, [])

  return (
    <AvisosProvider>
      {usuario === undefined ? <Cargando />
        : usuario === null ? <Login alIngresar={setUsuario} />
        : <SesionProvider usuario={usuario} alSalir={alSalir}><Aplicacion /></SesionProvider>}
    </AvisosProvider>
  )
}
