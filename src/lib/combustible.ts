/** Nivel 0–1 → porcentaje entero acotado 0–100 */
export function porcentajeNivel(nivel: number): number {
  return Math.round(Math.min(1, Math.max(0, nivel)) * 100)
}
