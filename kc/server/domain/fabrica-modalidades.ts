import { NotFoundError } from '../utils/errors.ts'
import {
  PrestamoEstudiantil, PrestamoHipotecario, PrestamoPersonal, PrestamoVehicular,
  type ModalidadPrestamo, type ParametrosModalidad,
} from './modalidades.ts'

type Constructor = new (params: ParametrosModalidad) => ModalidadPrestamo

/** Patrón Factory: el servicio pide una modalidad por código sin conocer las clases concretas. */
export class ModalidadFactory {
  private static registro = new Map<string, Constructor>([
    ['PERSONAL', PrestamoPersonal],
    ['ESTUDIANTIL', PrestamoEstudiantil],
    ['HIPOTECARIO', PrestamoHipotecario],
    ['VEHICULAR', PrestamoVehicular],
  ])

  /** Punto de extensión: una modalidad nueva se registra con una línea. */
  static registrar(codigo: string, ctor: Constructor): void {
    this.registro.set(codigo, ctor)
  }

  static crear(params: ParametrosModalidad): ModalidadPrestamo {
    const Ctor = this.registro.get(params.codigo)
    if (!Ctor) throw new NotFoundError(`No existe una implementación para la modalidad ${params.codigo}.`)
    return new Ctor(params)
  }
}
