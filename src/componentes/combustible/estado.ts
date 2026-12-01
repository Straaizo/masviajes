import { calcularIva, TOLERANCIA_BOLETA } from '@/lib/validaciones'
import type { BoletaCombustible, CargaCombustible, ComprobanteTransferencia } from '@/tipos/modelo'

/** Estado de un documento (spec UX §4.2). */
export type EstadoDoc = 'completo' | 'sin_foto' | 'falta' | 'diferencias'

export function boletaCuadra(b: Pick<BoletaCombustible, 'neto' | 'iva' | 'total'>): boolean {
  return Math.abs(b.neto + b.iva - b.total) <= TOLERANCIA_BOLETA
}

export function ivaCorrecto(b: Pick<BoletaCombustible, 'neto' | 'iva'>): boolean {
  return Math.abs(calcularIva(b.neto) - b.iva) <= TOLERANCIA_BOLETA
}

export function estadoComprobante(c: ComprobanteTransferencia | null, montoCarga: number): EstadoDoc {
  if (!c) return 'falta'
  if (c.monto > 0 && Math.abs(c.monto - montoCarga) > TOLERANCIA_BOLETA) return 'diferencias'
  return c.foto_local && c.monto > 0 ? 'completo' : 'sin_foto'
}

export function estadoBoleta(b: BoletaCombustible | null): EstadoDoc {
  if (!b) return 'falta'
  if (!boletaCuadra(b)) return 'diferencias'
  return b.foto_local && b.total > 0 ? 'completo' : 'sin_foto'
}

export function estadosCarga(carga: Pick<CargaCombustible, 'comprobante' | 'boleta' | 'monto'>) {
  return { comprobante: estadoComprobante(carga.comprobante, carga.monto), boleta: estadoBoleta(carga.boleta) }
}

/** true si a la carga le falta un documento o alguno necesita revisión. */
export function cargaConPendiente(carga: Pick<CargaCombustible, 'comprobante' | 'boleta' | 'monto'>): boolean {
  const e = estadosCarga(carga)
  return e.comprobante !== 'completo' || e.boleta !== 'completo'
}

export interface Verificacion {
  texto: string
  ok: boolean
}

/** Verificaciones visibles en el detalle de una carga (admin). */
export function verificacionesCarga(carga: Pick<CargaCombustible, 'comprobante' | 'boleta' | 'monto'>): Verificacion[] {
  const lista: Verificacion[] = []
  if (carga.boleta) {
    lista.push({ texto: 'Neto + IVA = total', ok: boletaCuadra(carga.boleta) })
    lista.push({ texto: 'IVA 19 % del neto', ok: ivaCorrecto(carga.boleta) })
    lista.push({ texto: 'Boleta = monto total', ok: Math.abs(carga.boleta.total - carga.monto) <= TOLERANCIA_BOLETA })
  }
  if (carga.comprobante)
    lista.push({ texto: 'Comprobante = monto total', ok: Math.abs(carga.comprobante.monto - carga.monto) <= TOLERANCIA_BOLETA })
  return lista
}

/** 'YYYY-MM-DD' → 'dd-mm-aaaa' */
export const fechaTabla = (iso: string) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`

export type TipoDoc = 'comprobante' | 'boleta'

export const NOMBRE_DOC: Record<TipoDoc, string> = { comprobante: 'Comprobante', boleta: 'Boleta' }

/** Texto de la insignia de un documento. */
export function textoEstadoDoc(tipo: TipoDoc, estado: EstadoDoc): string {
  switch (estado) {
    case 'completo':
      return NOMBRE_DOC[tipo]
    case 'sin_foto':
      return 'Falta foto'
    case 'falta':
      return tipo === 'comprobante' ? 'Falta comprobante' : 'Falta boleta'
    case 'diferencias':
      return tipo === 'comprobante' ? 'Revisar comprobante' : 'Revisar boleta'
  }
}

/** Insignia de un documento: icono + texto, nunca solo color. */
