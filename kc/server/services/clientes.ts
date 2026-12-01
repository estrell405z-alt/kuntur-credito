import type { ClienteRepositorio, DatosCliente } from '../repositories/clientes.ts'
import { ConflictError, NotFoundError } from '../utils/errors.ts'

export class ClienteService {
  constructor(private readonly repo: ClienteRepositorio) {}

  listar(q?: string, estudiante?: boolean) { return this.repo.listar(q, estudiante) }

  obtener(id: number) {
    const c = this.repo.obtener(id)
    if (!c) throw new NotFoundError('Cliente no encontrado.')
    return c
  }

  crear(d: DatosCliente) {
    if (this.repo.obtenerPorDni(d.dni)) throw new ConflictError('Ya existe un cliente con este DNI.')
    return this.obtener(this.repo.crear(d))
  }

  actualizar(id: number, d: DatosCliente) {
    this.obtener(id)
    const otro = this.repo.obtenerPorDni(d.dni)
    if (otro && otro.id !== id) throw new ConflictError('Ya existe un cliente con este DNI.')
    this.repo.actualizar(id, d)
    return this.obtener(id)
  }

  eliminar(id: number): void {
    const c = this.obtener(id)
    if (c.prestamos > 0) throw new ConflictError('No se puede eliminar un cliente con préstamos.')
    this.repo.eliminar(id)
  }
}
