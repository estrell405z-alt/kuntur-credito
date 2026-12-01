export class ApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message) }
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE'

async function pedir<T>(metodo: Metodo, ruta: string, cuerpo?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${ruta}`, {
      method: metodo,
      headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Verifica que esté en ejecución.', 0)
  }
  const datos = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && ruta !== '/auth/login') window.dispatchEvent(new Event('kc:sesion-expirada'))
    throw new ApiError((datos as { error?: string }).error ?? 'Ocurrió un error inesperado.', res.status)
  }
  return datos as T
}

export const api = {
  get: <T>(ruta: string) => pedir<T>('GET', ruta),
  post: <T>(ruta: string, cuerpo?: unknown) => pedir<T>('POST', ruta, cuerpo ?? {}),
  put: <T>(ruta: string, cuerpo: unknown) => pedir<T>('PUT', ruta, cuerpo),
  delete: <T>(ruta: string) => pedir<T>('DELETE', ruta),
}

export const consulta = (params: Record<string, string | undefined>): string => {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => { if (v) p.set(k, v) })
  const s = p.toString()
  return s ? `?${s}` : ''
}
