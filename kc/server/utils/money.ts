export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100

export const soles = (n: number): string =>
  `S/ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
