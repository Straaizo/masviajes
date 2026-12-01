import { formatearCLP } from '@/lib/formato'

/** Texto del cuadre: "Cuadra" / "Faltan $X por asociar" / "Los viajes suman $X más que el pago". */
export function textoCuadre(montoPago: number, montoViajes: number): { cuadra: boolean; texto: string } {
  const diferencia = montoPago - montoViajes
  if (diferencia === 0) return { cuadra: true, texto: 'Cuadra' }
  if (diferencia > 0) return { cuadra: false, texto: `Faltan ${formatearCLP(diferencia)} por asociar` }
  return { cuadra: false, texto: `Los viajes suman ${formatearCLP(-diferencia)} más que el pago` }
}
