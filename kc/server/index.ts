import { config } from './config.ts'
import { crearApp } from './app.ts'
import { abrirBase } from './db/connection.ts'

const db = abrirBase(config.dbPath)
crearApp(db).listen(config.port, () => {
  console.log(`KunturCrédito API lista en http://localhost:${config.port}  (base de datos: ${config.dbPath})`)
})
