import express, { type ErrorRequestHandler } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { ZodError } from 'zod'
import { config } from './config.ts'
import { crearServicios } from './container.ts'
import type { Db } from './db/connection.ts'
import { crearRouterApi } from './routes/api.ts'
import { AppError, NotFoundError } from './utils/errors.ts'

export function crearApp(db: Db) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '100kb' }))
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'same-origin')
    next()
  })

  app.use('/api', crearRouterApi(crearServicios(db)))
  app.use('/api', () => { throw new NotFoundError('Ruta no encontrada.') })

  // En producción el mismo servidor entrega la aplicación compilada.
  const dist = path.resolve('dist')
  if (config.isProd && fs.existsSync(dist)) {
    app.use(express.static(dist))
    app.use((_req, res) => { res.sendFile(path.join(dist, 'index.html')) })
  }

  const manejarError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
      res.status(422).json({ error: err.issues[0]?.message ?? 'Datos inválidos.' })
    } else if (err instanceof AppError) {
      res.status(err.status).json({ error: err.message })
    } else if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'El cuerpo de la solicitud no es un JSON válido.' })
    } else {
      console.error(err)
      res.status(500).json({ error: 'Ocurrió un error interno. Inténtalo nuevamente.' })
    }
  }
  app.use(manejarError)
  return app
}
