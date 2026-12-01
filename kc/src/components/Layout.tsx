import { useState, type ReactNode } from 'react'
import { useSesion } from '../lib/hooks'
import { fecha, iniciales } from '../lib/format'
import { ir } from '../lib/ruta'
import { Icono, Logo, type NombreIcono } from './ui'

interface ItemMenu { ruta: string; etiqueta: string; icono: NombreIcono; roles: ('ASESOR' | 'CAJERO')[] }
const MENU: ItemMenu[] = [
  { ruta: '/', etiqueta: 'Panel', icono: 'panel', roles: ['ASESOR', 'CAJERO'] },
  { ruta: '/clientes', etiqueta: 'Clientes', icono: 'clientes', roles: ['ASESOR'] },
  { ruta: '/solicitudes', etiqueta: 'Solicitudes', icono: 'solicitudes', roles: ['ASESOR'] },
  { ruta: '/prestamos', etiqueta: 'Préstamos', icono: 'prestamos', roles: ['ASESOR', 'CAJERO'] },
  { ruta: '/pagos', etiqueta: 'Pagos', icono: 'pagos', roles: ['ASESOR', 'CAJERO'] },
  { ruta: '/mora', etiqueta: 'Mora y cobranzas', icono: 'mora', roles: ['ASESOR'] },
  { ruta: '/productos', etiqueta: 'Productos', icono: 'productos', roles: ['ASESOR'] },
  { ruta: '/notificaciones', etiqueta: 'Notificaciones', icono: 'notificaciones', roles: ['ASESOR'] },
  { ruta: '/configuracion', etiqueta: 'Configuración', icono: 'configuracion', roles: ['ASESOR'] },
]

const activo = (ruta: string, item: string) => (item === '/' ? ruta === '/' : ruta === item || ruta.startsWith(`${item}/`))

export function Layout({ ruta, fechaSistema, children }: { ruta: string; fechaSistema: string | null; children: ReactNode }) {
  const { usuario, salir } = useSesion()
  const [abierto, setAbierto] = useState(false)
  const items = MENU.filter((m) => m.roles.includes(usuario.rol))
  const rolTexto = usuario.rol === 'ASESOR' ? 'Asesor de créditos' : 'Cajero'

  return (
    <div className="min-h-screen overflow-x-hidden font-sans">
      {abierto && <button className="fixed inset-0 z-30 bg-black/40 lg:hidden" aria-label="Cerrar navegación" onClick={() => setAbierto(false)} />}

      <aside className={`no-imprimir fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-noche text-white transition-transform xl:w-[260px] ${abierto ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="px-6 pb-8 pt-8">
          <Logo />
          <p className="ml-[50px] mt-1 text-[10px] tracking-[1.4px] text-slate-300">FINANCIERA KUNTUR S.A.</p>
        </div>
        <nav aria-label="Navegación principal" className="space-y-1 px-3">
          {items.map((m) => {
            const sel = activo(ruta, m.ruta)
            return (
              <a key={m.ruta} href={`#${m.ruta}`} onClick={() => setAbierto(false)} aria-current={sel ? 'page' : undefined}
                className={`relative flex min-h-12 items-center gap-3 rounded-lg px-4 text-sm ${sel ? 'bg-[#233653] font-medium text-white before:absolute before:-left-3 before:h-7 before:w-1 before:rounded-r before:bg-oro' : 'text-slate-300 hover:bg-[#1b2e4c]'}`}>
                <Icono nombre={m.icono} />{m.etiqueta}
              </a>
            )
          })}
        </nav>
        <div className="mt-auto p-5">
          <div className="rounded-lg border border-[#34445C] bg-[#172945] p-4">
            <div className="mb-1 flex items-center gap-2 text-sm"><span className="h-2 w-2 rounded-full bg-emerald-500" />Sistema operativo</div>
            <p className="text-xs text-slate-300">Tu gestión, siempre al día.</p>
          </div>
        </div>
      </aside>

      <div className="lg:ml-[248px] xl:ml-[260px]">
        <header className="no-imprimir flex min-h-[72px] items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 xl:px-8">
          <button className="flex h-11 w-11 items-center justify-center rounded-lg text-xl lg:hidden" onClick={() => setAbierto(true)} aria-label="Abrir menú">☰</button>
          <form className="hidden max-w-sm flex-1 items-center gap-3 text-suave md:flex" role="search"
            onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); ir(`/prestamos?q=${encodeURIComponent(String(q ?? ''))}`) }}>
            <Icono nombre="buscar" />
            <input name="q" aria-label="Buscar por DNI o código de préstamo" placeholder="Buscar por DNI o código de préstamo…" className="min-h-11 w-full text-sm text-tinta outline-none" />
          </form>
          <div className="ml-auto flex items-center gap-4 xl:gap-6">
            {fechaSistema && (
              <a href={usuario.rol === 'ASESOR' ? '#/configuracion' : undefined} className="hidden min-h-11 items-center gap-2 text-xs text-suave md:flex" title="Fecha del sistema (simulación)">
                <Icono nombre="calendario" /><span>Fecha del sistema: <strong className="font-medium text-[#34445C]">{fecha(fechaSistema)}</strong></span>
              </a>
            )}
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF0F8] text-sm font-semibold text-andino" aria-hidden="true">{iniciales(usuario.nombre)}</span>
              <span className="hidden text-left xl:block">
                <strong className="block text-sm font-semibold">{usuario.nombre}</strong>
                <span className="text-xs text-suave">{rolTexto}</span>
              </span>
              <button onClick={salir} className="min-h-11 rounded-lg border border-slate-200 px-3 text-sm text-[#34445C] hover:bg-slate-50">Cerrar sesión</button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1540px] p-5 xl:px-8 xl:py-6">{children}</main>
        <footer className="no-imprimir mx-auto max-w-[1540px] border-t border-slate-200 px-5 py-4 text-xs text-suave xl:px-8">
          © 2026 Financiera Kuntur S.A. · Todos los derechos reservados.
        </footer>
      </div>
    </div>
  )
}
