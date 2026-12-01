import type { CargaCombustible, EstadoDocumentosCarga, Viaje } from '@/tipos/modelo'

/** Código correlativo 'VJ-####'. */
export function siguienteCodigo(codigos: readonly string[]): string {
  const max = codigos.reduce((acc, c) => {
    const n = Number(c.replace(/\D/g, ''))
    return Number.isFinite(n) && n > acc ? n : acc
  }, 0)
  return `VJ-${String(max + 1).padStart(4, '0')}`
}

/** Un conductor puede tener solo un viaje en curso. */
export function puedeIniciarViaje(viajesDelConductor: readonly Pick<Viaje, 'estado'>[]): boolean {
  return !viajesDelConductor.some((v) => v.estado === 'en_curso')
}

/** Segundos del cronómetro: desde inicio_at hasta fin_at (o ahora si no ha terminado). */
export function segundosViaje(viaje: Pick<Viaje, 'inicio_at' | 'fin_at'>, ahora: Date = new Date()): number {
  if (!viaje.inicio_at) return 0
  const fin = viaje.fin_at ? new Date(viaje.fin_at).getTime() : ahora.getTime()
  return Math.max(0, Math.floor((fin - new Date(viaje.inicio_at).getTime()) / 1000))
}

/** Estado de los documentos de una carga: completa / falta boleta / falta comprobante / sin documentos. */
export function estadoDocumentosCarga(carga: Pick<CargaCombustible, 'comprobante' | 'boleta'>): EstadoDocumentosCarga {
  if (carga.comprobante && carga.boleta) return 'completa'
  if (carga.comprobante) return 'falta_boleta'
  if (carga.boleta) return 'falta_comprobante'
  return 'sin_documentos'
}

export interface ResumenViajes {
  /** Viajes no cancelados */
  viajes: number
  completados: number
  km: number
  /** Σ Pago Móvil de completados */
  cobrado: number
  /** Σ Valor de completados */
  comision: number
  pagado: number
  pendiente_pago: number
}

/** Resumen para "Hoy" del conductor y totales de listados. */
export function resumirViajes(
  viajes: readonly Pick<Viaje, 'estado' | 'km' | 'pago_movil' | 'valor' | 'estado_pago'>[],
): ResumenViajes {
  const completados = viajes.filter((v) => v.estado === 'completado')
  const suma = (lista: typeof completados, f: (v: (typeof completados)[number]) => number) =>
    lista.reduce((s, v) => s + f(v), 0)
  const cobrado = suma(completados, (v) => v.pago_movil ?? 0)
  const pagado = suma(
    completados.filter((v) => v.estado_pago === 'pagado'),
    (v) => v.pago_movil ?? 0,
  )
  return {
    viajes: viajes.filter((v) => v.estado !== 'cancelado').length,
    completados: completados.length,
    km: Math.round(suma(completados, (v) => v.km ?? 0) * 10) / 10,
    cobrado,
    comision: suma(completados, (v) => v.valor ?? 0),
    pagado,
    pendiente_pago: cobrado - pagado,
  }
}
