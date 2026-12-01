import { useEffect, useState } from 'react'

const actual = () => window.location.hash.replace(/^#/, '') || '/'

/** Router mínimo basado en el hash de la URL (#/prestamos/PR-0001). */
export function useRuta(): string {
  const [ruta, setRuta] = useState(actual)
  useEffect(() => {
    const alCambiar = () => { setRuta(actual()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])
  return ruta
}

export const ir = (ruta: string): void => { window.location.hash = ruta }

/** Separa "/prestamos?q=ana" en camino y parámetros. */
export function analizarRuta(ruta: string): { camino: string; params: URLSearchParams } {
  const [camino, consulta = ''] = ruta.split('?')
  return { camino: camino.replace(/\/+$/, '') || '/', params: new URLSearchParams(consulta) }
}
