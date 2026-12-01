import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sembrar } from './seed.ts'

export type Db = Database.Database

const SCHEMA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql')
const SCHEMA_VERSION = 1

/** Abre la base (o la crea), aplica el esquema si es nueva y siembra el catálogo inicial. */
export function abrirBase(ruta: string): Db {
  if (ruta !== ':memory:') fs.mkdirSync(path.dirname(ruta), { recursive: true })
  const db = new Database(ruta)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  const version = db.pragma('user_version', { simple: true }) as number
  if (version === 0) {
    db.exec(fs.readFileSync(SCHEMA, 'utf8'))
    db.pragma(`user_version = ${SCHEMA_VERSION}`)
  }
  sembrar(db)
  return db
}
