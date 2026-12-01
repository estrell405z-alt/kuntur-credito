import type { NextFunction, Request, Response } from 'express'
import { config } from '../config.ts'
import type { UsuarioSesion } from '../services/auth.ts'
import type { Servicios } from '../container.ts'
import { ForbiddenError, UnauthorizedError } from '../utils/errors.ts'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioSesion
    }
  }
}

export function leerCookie(req: Request, nombre: string): string | undefined {
  const cabecera = req.headers.cookie
  if (!cabecera) return undefined
  for (const par of cabecera.split(';')) {
    const [k, ...v] = par.trim().split('=')
    if (k === nombre) return decodeURIComponent(v.join('='))
  }
  return undefined
}

export const tokenDe = (req: Request) => leerCookie(req, config.cookieName)

export const requiereSesion = (servicios: Servicios) => (req: Request, _res: Response, next: NextFunction) => {
  const usuario = servicios.auth.usuarioDeSesion(tokenDe(req))
  if (!usuario) throw new UnauthorizedError()
  req.usuario = usuario
  next()
}

export const requiereRol = (...roles: UsuarioSesion['rol'][]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.usuario || !roles.includes(req.usuario.rol)) throw new ForbiddenError()
  next()
}
