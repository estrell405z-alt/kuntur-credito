import { useState, type FormEvent } from 'react'
import { Boton, Campo, Logo } from '../components/ui'
import { api, ApiError } from '../lib/api'
import type { Usuario } from '../lib/types'

export function Login({ alIngresar }: { alIngresar: (u: Usuario) => void }) {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setCargando(true)
    try {
      const r = await api.post<{ usuario: Usuario }>('/auth/login', { usuario, clave })
      window.location.hash = '/'
      alIngresar(r.usuario)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-white md:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-noche p-12 text-white md:flex">
        <Logo />
        <div className="absolute -right-10 top-1/3 text-[260px] leading-none text-[#203352]" aria-hidden="true">✣</div>
        <div className="relative">
          <p className="mb-4 text-sm tracking-widest text-oro">FINANCIERA KUNTUR S.A.</p>
          <h1 className="max-w-md text-5xl font-semibold leading-tight">Créditos con cuotas transparentes.</h1>
          <p className="mt-6 text-slate-300">Impulsamos tus metas. Construimos confianza.</p>
        </div>
        <p className="text-sm text-slate-300">Hecho para crecer contigo. Hecho en Perú.</p>
      </div>

      <form onSubmit={enviar} className="m-auto w-full max-w-md space-y-6 p-8" noValidate>
        <div className="md:hidden"><Logo oscuro={false} /></div>
        <div>
          <h2 className="text-3xl font-semibold">Bienvenido de nuevo</h2>
          <p className="mt-2 text-suave">Ingresa a tu espacio de trabajo.</p>
        </div>
        <Campo etiqueta="Usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoFocus
          placeholder="Tu usuario o tu nombre completo" />
        <Campo etiqueta="Contraseña" type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password"
          placeholder="Ingresa tu contraseña" />
        {error && <p role="alert" className="rounded-lg bg-[#FDECEC] px-4 py-3 text-sm text-[#AF3030]">{error}</p>}
        <Boton type="submit" cargando={cargando} disabled={!usuario || !clave} className="w-full">Ingresar</Boton>
      </form>
    </div>
  )
}
