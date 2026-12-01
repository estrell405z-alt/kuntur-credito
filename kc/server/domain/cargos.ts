import { round2 } from '../utils/money.ts'
import type { CalculadoraCuota } from './modalidades.ts'
import { NotFoundError } from '../utils/errors.ts'

export interface LineaCuota {
  codigo: string
  nombre: string
  monto: number
}

/** Patrón Decorator: componente de cuota al que se le pueden sumar cargos opcionales. */
export interface ComponenteCuota {
  calcular(monto: number, plazoMeses: number): number
  desglose(monto: number, plazoMeses: number): LineaCuota[]
}

export class CuotaBase implements ComponenteCuota {
  constructor(private readonly calculadora: CalculadoraCuota) {}
  calcular(monto: number, plazoMeses: number): number {
    return this.calculadora.calcularCuota(monto, plazoMeses)
  }
  desglose(monto: number, plazoMeses: number): LineaCuota[] {
    return [{ codigo: 'CUOTA_BASE', nombre: 'Cuota base', monto: this.calcular(monto, plazoMeses) }]
  }
}

export abstract class CargoAdicionalDecorator implements ComponenteCuota {
  constructor(
    protected readonly envuelto: ComponenteCuota,
    protected readonly codigo: string,
    protected readonly nombre: string,
    protected readonly valor: number,
  ) {}

  protected abstract cargo(monto: number, plazoMeses: number): number

  calcular(monto: number, plazoMeses: number): number {
    return round2(this.envuelto.calcular(monto, plazoMeses) + this.cargo(monto, plazoMeses))
  }
  desglose(monto: number, plazoMeses: number): LineaCuota[] {
    return [...this.envuelto.desglose(monto, plazoMeses), { codigo: this.codigo, nombre: this.nombre, monto: this.cargo(monto, plazoMeses) }]
  }
}

/** Seguro de desgravamen: porcentaje mensual del monto desembolsado. */
export class SeguroDesgravamen extends CargoAdicionalDecorator {
  protected cargo(monto: number): number { return round2(monto * this.valor) }
}
/** Seguro de vida: monto fijo mensual. */
export class SeguroVida extends CargoAdicionalDecorator {
  protected cargo(): number { return round2(this.valor) }
}
/** Comisión por envío físico del estado de cuenta: monto fijo mensual. */
export class ComisionEnvioFisico extends CargoAdicionalDecorator {
  protected cargo(): number { return round2(this.valor) }
}

type CtorCargo = new (e: ComponenteCuota, codigo: string, nombre: string, valor: number) => CargoAdicionalDecorator
const registro = new Map<string, CtorCargo>([
  ['DESGRAVAMEN', SeguroDesgravamen],
  ['VIDA', SeguroVida],
  ['ENVIO_FISICO', ComisionEnvioFisico],
])

/** Un cargo nuevo = una clase nueva + una entrada aquí (y una fila en la tabla `cargos`). */
export function registrarCargo(codigo: string, ctor: CtorCargo): void {
  registro.set(codigo, ctor)
}

export interface DefinicionCargo { codigo: string; nombre: string; valor: number }

/** Envuelve la cuota base con los decoradores de los cargos seleccionados, en cualquier combinación. */
export function armarCuota(calculadora: CalculadoraCuota, cargos: DefinicionCargo[]): ComponenteCuota {
  return cargos.reduce<ComponenteCuota>((acc, c) => {
    const Ctor = registro.get(c.codigo)
    if (!Ctor) throw new NotFoundError(`No existe una implementación para el cargo ${c.codigo}.`)
    return new Ctor(acc, c.codigo, c.nombre, c.valor)
  }, new CuotaBase(calculadora))
}
