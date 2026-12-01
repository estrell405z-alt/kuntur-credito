import type { ReporteCrediticio } from './riesgo.ts'

export const SCORE_MINIMO = 600
export const RATIO_CUOTA_INGRESO_MAX = 0.4
export const CALIFICACIONES_ACEPTADAS = ['NOR', 'CPP']

export interface ResultadoEvaluacion {
  cumple: boolean
  ratioCuotaIngreso: number
  motivos: string[]
}

/** Reglas de la evaluación crediticia (RF06). */
export function evaluarSolicitud(reporte: ReporteCrediticio, cuotaTotal: number, ingresoMensual: number): ResultadoEvaluacion {
  const motivos: string[] = []
  if (reporte.score < SCORE_MINIMO) motivos.push(`Score crediticio ${reporte.score} menor al mínimo ${SCORE_MINIMO}`)
  if (!CALIFICACIONES_ACEPTADAS.includes(reporte.calificacion)) motivos.push(`Calificación SBS ${reporte.calificacion} no aceptada`)
  const ratio = cuotaTotal / ingresoMensual
  if (ratio > RATIO_CUOTA_INGRESO_MAX) {
    motivos.push(`La cuota (${(ratio * 100).toFixed(1)} % del ingreso) supera el máximo de ${RATIO_CUOTA_INGRESO_MAX * 100} %`)
  }
  return { cumple: motivos.length === 0, ratioCuotaIngreso: Math.round(ratio * 10_000) / 10_000, motivos }
}
