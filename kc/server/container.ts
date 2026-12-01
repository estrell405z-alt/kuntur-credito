import type { Db } from './db/connection.ts'
import { CentralRiesgoAdapter, CentralRiesgosExterna } from './domain/riesgo.ts'
import { CatalogoRepositorio } from './repositories/catalogo.ts'
import { ClienteRepositorio } from './repositories/clientes.ts'
import { ConfiguracionRepositorio } from './repositories/configuracion.ts'
import { PrestamoRepositorio } from './repositories/prestamos.ts'
import { UsuarioRepositorio } from './repositories/usuarios.ts'
import { AuthService } from './services/auth.ts'
import { ClienteService } from './services/clientes.ts'
import { ConsultasService } from './services/consultas.ts'
import { PrestamoService } from './services/prestamos.ts'

/** Raíz de composición: aquí (y solo aquí) se conectan las implementaciones concretas. */
export function crearServicios(db: Db) {
  const usuarios = new UsuarioRepositorio(db)
  const clientes = new ClienteRepositorio(db)
  const catalogo = new CatalogoRepositorio(db)
  const prestamos = new PrestamoRepositorio(db)
  const config = new ConfiguracionRepositorio(db)
  const riesgo = new CentralRiesgoAdapter(new CentralRiesgosExterna(db))

  return {
    auth: new AuthService(usuarios),
    clientes: new ClienteService(clientes),
    prestamos: new PrestamoService(db, prestamos, clientes, catalogo, config, riesgo),
    consultas: new ConsultasService(db, config, clientes),
    catalogo,
  }
}

export type Servicios = ReturnType<typeof crearServicios>
