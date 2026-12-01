import fs from 'node:fs'
import { config } from '../config.ts'

if (config.dbPath !== ':memory:') {
  for (const sufijo of ['', '-wal', '-shm']) fs.rmSync(config.dbPath + sufijo, { force: true })
  console.log(`Base de datos eliminada: ${config.dbPath}. Se creará de nuevo al iniciar el servidor.`)
}
