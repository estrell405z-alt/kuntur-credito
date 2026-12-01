import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, ApiError } from './api'
import type { Usuario } from './types'

/* ------------------------------ carga de datos ------------------------------ */
export function useCarga<T>(cargar: () => Promise<T>, dependencias: unknown[] = []) {
  const [datos, setDatos] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const version = useRef(0)

  const recargar = useCallback(() => {
    const mia = ++version.current
    setCargando(true)
    cargar()
      .then((d) => { if (mia === version.current) { setDatos(d); setError('') } })
      .catch((e: unknown) => { if (mia === version.current) setError(e instanceof ApiError ? e.message : 'Error inesperado.') })
      .finally(() => { if (mia === version.current) setCargando(false) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias)

  useEffect(recargar, [recargar])
  return { datos, error, cargando, recargar, setDatos }
}

/* --------------------------------- avisos --------------------------------- */
interface Aviso { id: number; texto: string; tipo: 'ok' | 'error' }
const AvisosContext = createContext<(texto: string, tipo?: Aviso['tipo']) => void>(() => {})
export const useAviso = () => useContext(AvisosContext)

export function AvisosProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const mostrar = useCallback((texto: string, tipo: Aviso['tipo'] = 'ok') => {
    const id = Date.now() + Math.random()
    setAvisos((a) => [...a, { id, texto, tipo }])
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 4500)
  }, [])
  return (
    <AvisosContext.Provider value={mostrar}>
      {children}
      <div className="fixed bottom-6 right-6 z-[60] flex max-w-[90vw] flex-col gap-2" role="status" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`rounded-xl border bg-white px-5 py-3.5 text-sm shadow-xl ${a.tipo === 'ok' ? 'border-emerald-200 text-[#16653F]' : 'border-red-200 text-[#AF3030]'}`}>
            {a.tipo === 'ok' ? '✓' : '!'} {a.texto}
          </div>
        ))}
      </div>
    </AvisosContext.Provider>
  )
}

/* -------------------------------- sesión -------------------------------- */
interface SesionCtx {
  usuario: Usuario
  salir: () => Promise<void>
}
const Sesion = createContext<SesionCtx | null>(null)
export const useSesion = (): SesionCtx => {
  const s = useContext(Sesion)
  if (!s) throw new Error('useSesion debe usarse dentro de <SesionProvider>')
  return s
}

export function SesionProvider({ usuario, alSalir, children }: { usuario: Usuario; alSalir: () => void; children: ReactNode }) {
  const salir = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {})
    alSalir()
  }, [alSalir])
  return <Sesion.Provider value={{ usuario, salir }}>{children}</Sesion.Provider>
}
