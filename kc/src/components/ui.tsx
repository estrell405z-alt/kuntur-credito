import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import type { Estado } from '../lib/types'

/* --------------------------------- íconos --------------------------------- */
const RUTAS = {
  panel: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  clientes: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M17 11h6',
  solicitudes: 'M14 2H6a2 2 0 0 0-2 2v16h16V8z M14 2v6h6 M8 12h8 M8 16h5',
  prestamos: 'M3 7h18v14H3z M7 7V3h10v4 M3 12h18 M10 12v3h4v-3',
  pagos: 'M2 5h20v14H2z M2 9h20 M6 15h3',
  mora: 'M12 3 2 21h20z M12 9v5 M12 17v1',
  productos: 'm12 2 10 6-10 6L2 8z M2 13l10 6 10-6 M2 18l10 6 10-6',
  notificaciones: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  configuracion: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 4-3 1-1 4H9l-1-4-3-1-2-4 2-5 3-1z',
  calendario: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  buscar: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12 m5 11 5 5',
} as const
export type NombreIcono = keyof typeof RUTAS

export function Icono({ nombre, className = '' }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg className={`h-5 w-5 shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={RUTAS[nombre]} />
    </svg>
  )
}

export function Logo({ oscuro = true }: { oscuro?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 48 40" className="h-10 w-10 shrink-0 text-oro" aria-hidden="true">
        <path fill="currentColor" d="M1 6 20 14 24 9 28 14 47 6 38 23 29 21 24 35 19 21 10 23z" />
        <path fill={oscuro ? '#0F1F3D' : '#fff'} d="m9 12 12 7-3-1-6-1zm30 0-12 7 3-1 6-1z" />
      </svg>
      <span className="text-xl font-semibold tracking-tight">Kuntur<span className="text-oro">Crédito</span></span>
    </div>
  )
}

/* -------------------------------- controles -------------------------------- */
const base = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-oro disabled:cursor-not-allowed disabled:opacity-50'
const variantes = {
  primario: 'bg-andino text-white hover:bg-[#153c70]',
  secundario: 'border border-slate-200 bg-white text-[#34445C] hover:bg-slate-50',
  peligro: 'bg-[#C93B3B] text-white hover:bg-[#a82f2f]',
  texto: 'text-andino hover:bg-blue-50',
} as const

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: keyof typeof variantes
  cargando?: boolean
}
export function Boton({ variante = 'primario', cargando = false, disabled, className = '', children, type = 'button', ...resto }: BotonProps) {
  return (
    <button type={type} disabled={disabled || cargando} className={`${base} ${variantes[variante]} ${className}`} {...resto}>
      {cargando && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
      {children}
    </button>
  )
}

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string
  error?: string
  ayuda?: string
}
export function Campo({ etiqueta, error, ayuda, className = '', ...resto }: CampoProps) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-[#34445C]">{etiqueta}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={error || ayuda ? `${id}-d` : undefined}
        className={`mt-2 min-h-11 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-2 ${error ? 'border-red-400 focus:ring-red-100' : 'border-slate-200 focus:border-andino focus:ring-blue-100'}`}
        {...resto} />
      {(error || ayuda) && <p id={`${id}-d`} className={`mt-1.5 text-xs ${error ? 'text-[#AF3030]' : 'text-suave'}`}>{error || ayuda}</p>}
    </div>
  )
}

export function Selector({ etiqueta, className = '', children, ...resto }: SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-[#34445C]">{etiqueta}</label>
      <select id={id} className="mt-2 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-andino focus:ring-2 focus:ring-blue-100" {...resto}>
        {children}
      </select>
    </div>
  )
}

export function Interruptor({ marcado, alCambiar, etiqueta }: { marcado: boolean; alCambiar: (v: boolean) => void; etiqueta: string }) {
  return (
    <button type="button" role="switch" aria-checked={marcado} aria-label={etiqueta} onClick={() => alCambiar(!marcado)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-oro ${marcado ? 'bg-andino' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${marcado ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  )
}

/* ------------------------------ presentación ------------------------------ */
const COLOR_ESTADO: Record<string, string> = {
  VIGENTE: 'bg-[#E8F5EE] text-[#16653F]', PAGADA: 'bg-[#E8F5EE] text-[#16653F]', 'Sí': 'bg-[#E8F5EE] text-[#16653F]',
  EN_MORA: 'bg-[#FDECEC] text-[#AF3030]', VENCIDA: 'bg-[#FDECEC] text-[#AF3030]',
  APROBADO: 'bg-[#EAF1FC] text-andino', SOLICITADO: 'bg-[#FFF5DD] text-[#8A5F0A]',
  RECHAZADO: 'bg-[#F8E9E3] text-terracota', CANCELADO: 'bg-slate-200 text-slate-700',
}
export function Insignia({ valor }: { valor: Estado | string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${COLOR_ESTADO[valor] ?? 'bg-slate-100 text-slate-600'}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />{valor.replace('_', ' ')}
    </span>
  )
}

export const seccion = 'rounded-xl border border-[#E5EAF0] bg-white shadow-[0_2px_5px_#0f1f3d05]'

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`${seccion} ${className}`}>{children}</section>
}

export function Vacio({ texto }: { texto: string }) {
  return <p className="p-12 text-center text-sm text-suave">{texto}</p>
}

export function Cargando() {
  return (
    <div className="flex items-center justify-center gap-3 p-12 text-sm text-suave" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-andino border-t-transparent" />Cargando…
    </div>
  )
}

export function ErrorCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className={`${seccion} flex flex-col items-center gap-4 p-12 text-center`} role="alert">
      <p className="text-sm text-[#AF3030]">{mensaje}</p>
      <Boton variante="secundario" onClick={reintentar}>Reintentar</Boton>
    </div>
  )
}

export function Titulo({ titulo, descripcion, acciones }: { titulo: string; descripcion?: string; acciones?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.7px]">{titulo}</h1>
        {descripcion && <p className="mt-1.5 text-sm text-suave">{descripcion}</p>}
      </div>
      {acciones}
    </div>
  )
}

export function Tabla({ columnas, children }: { columnas: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-sm">
        <thead className="border-b border-slate-200 bg-[#FAFBFD] text-xs text-suave">
          <tr>{columnas.map((c) => <th key={c} scope="col" className="px-5 py-3.5 font-medium">{c}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

/* ---------------------------------- modal ---------------------------------- */
export function Modal({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const idTitulo = useId()
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null
    const el = ref.current
    el?.querySelector<HTMLElement>('input,select,textarea,button:not([aria-label="Cerrar diálogo"])')?.focus()
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar()
      if (e.key !== 'Tab' || !el) return
      const nodos = el.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,a[href]')
      if (!nodos.length) return
      const primero = nodos[0], ultimo = nodos[nodos.length - 1]
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus() }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus() }
    }
    document.addEventListener('keydown', alTeclear)
    return () => { document.removeEventListener('keydown', alTeclear); previo?.focus() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-noche/50 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={idTitulo} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-7 shadow-2xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 id={idTitulo} className="text-xl font-semibold">{titulo}</h2>
          <button aria-label="Cerrar diálogo" onClick={cerrar} className="flex h-11 w-11 items-center justify-center rounded-lg text-2xl text-suave hover:bg-slate-100">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Confirmacion({ titulo, mensaje, etiqueta, peligro, cargando, error, alConfirmar, cerrar }: {
  titulo: string; mensaje: ReactNode; etiqueta: string; peligro?: boolean; cargando?: boolean; error?: string
  alConfirmar: () => void; cerrar: () => void
}) {
  return (
    <Modal titulo={titulo} cerrar={cerrar}>
      <div className="space-y-5">
        <div className="text-sm text-[#34445C]">{mensaje}</div>
        {error && <p role="alert" className="text-sm text-[#AF3030]">{error}</p>}
        <div className="flex justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar}>Cancelar</Boton>
          <Boton variante={peligro ? 'peligro' : 'primario'} cargando={cargando} onClick={alConfirmar}>{etiqueta}</Boton>
        </div>
      </div>
    </Modal>
  )
}
