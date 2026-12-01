import type { Db } from '../db/connection.ts'

export class ConfiguracionRepositorio {
  constructor(private readonly db: Db) {}

  fechaSistema(): string {
    return (this.db.prepare("SELECT valor FROM configuracion WHERE clave = 'fecha_sistema'").get() as { valor: string }).valor
  }

  guardarFechaSistema(fecha: string): void {
    this.db.prepare("INSERT INTO configuracion (clave, valor) VALUES ('fecha_sistema', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor").run(fecha)
  }
}
