/**
 * Convierte texto escrito por el usuario (formato chileno) a número.
 * - Coma = decimal, punto = miles: "84.312" → 84312, "38,2" → 38.2, "1.234,5" → 1234.5
 * - Sin coma, un punto seguido de 1–2 dígitos se toma como decimal (teclados que solo muestran "."): "38.2" → 38.2
 * Devuelve null si está vacío o no es un número.
 */
export function parsearNumero(texto: string, decimales = 0): number | null {
  let limpio = texto.trim().replace(/\s/g, '')
  if (!limpio) return null
  const negativo = limpio.startsWith('-')
  if (negativo) limpio = limpio.slice(1)
  if (limpio.includes(',')) {
    limpio = limpio.replace(/\./g, '').replace(',', '.')
  } else if (/^\d+\.\d{1,2}$/.test(limpio) && decimales > 0) {
    // punto decimal
  } else {
    limpio = limpio.replace(/\./g, '')
  }
  if (!/^\d*\.?\d*$/.test(limpio) || limpio === '.' || limpio === '') return null
  const n = Number(limpio)
  if (!Number.isFinite(n)) return null
  const factor = 10 ** decimales
  const redondeado = Math.round(n * factor) / factor
  return negativo ? -redondeado : redondeado
}

/** 84312 → "84.312" ; 38.2 → "38,2" (hasta `decimales` decimales, sin ceros sobrantes). */
export function formatearNumeroCampo(valor: number | null, decimales = 0): string {
  if (valor === null || !Number.isFinite(valor)) return ''
  const signo = valor < 0 ? '-' : ''
  const [entero = '0', fraccion = ''] = Math.abs(valor).toFixed(decimales).split('.')
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const fraccionLimpia = fraccion.replace(/0+$/, '')
  return `${signo}${conMiles}${fraccionLimpia ? `,${fraccionLimpia}` : ''}`
}
