import type { EstadoPago, PagoRecibido, Viaje } from '@/tipos/modelo'
import { horaDeInstante } from './tarifas'

/* Asociación de pagos recibidos a viajes (spec sección 3, punto 9). Motor puro. */

type ViajeCobrable = Pick<Viaje, 'id' | 'fecha' | 'hora_programada' | 'inicio_at' | 'pago_movil'>

/** Hora 'HH:mm' para ordenar un viaje: la de inicio real si existe, si no la programada. */
export function horaReferencia(v: Pick<Viaje, 'hora_programada' | 'inicio_at'>): string {
  return v.inicio_at ? horaDeInstante(v.inicio_at) : (v.hora_programada ?? '')
}

/** Orden cronológico: fecha del servicio y luego hora (inicio real o programada). */
export function compararCronologico(
  a: Pick<Viaje, 'fecha' | 'hora_programada' | 'inicio_at'>,
  b: Pick<Viaje, 'fecha' | 'hora_programada' | 'inicio_at'>,
): number {
  return a.fecha.localeCompare(b.fecha) || horaReferencia(a).localeCompare(horaReferencia(b))
}

export function sumaPagoMovil(viajes: readonly Pick<Viaje, 'pago_movil'>[]): number {
  return viajes.reduce((s, v) => s + (v.pago_movil ?? 0), 0)
}

export interface SugerenciaAsignacion {
  viaje_ids: string[]
  /** Σ Pago Móvil de los viajes sugeridos */
  total_asignado: number
  /** monto − total asignado (positivo: sobra dinero sin asignar) */
  diferencia: number
}

/**
 * Auto-asignación "hasta cubrir el monto": recorre los viajes pendientes del más antiguo al más reciente y
 * toma cada viaje cuyo Pago Móvil completo cabe en lo que queda del pago (salta los que no caben).
 * El resultado se muestra al usuario para revisión antes de guardar.
 */
export function sugerirViajesParaPago(monto: number, pendientes: readonly ViajeCobrable[]): SugerenciaAsignacion {
  let restante = monto
  const viaje_ids: string[] = []
  for (const v of [...pendientes].sort(compararCronologico)) {
    const cobro = v.pago_movil ?? 0
    if (cobro <= 0 || cobro > restante) continue
    viaje_ids.push(v.id)
    restante -= cobro
    if (restante === 0) break
  }
  return { viaje_ids, total_asignado: monto - restante, diferencia: restante }
}

/**
 * Reparte el monto de un pago entre sus viajes en orden cronológico: cada viaje recibe hasta su Pago Móvil
 * y lo que no alcanza queda en 0. Devuelve el monto asignado por id de viaje.
 */
export function repartirPago(monto: number, viajes: readonly ViajeCobrable[]): Map<string, number> {
  const asignado = new Map<string, number>()
  let restante = Math.max(0, monto)
  for (const v of [...viajes].sort(compararCronologico)) {
    const parte = Math.min(Math.max(0, v.pago_movil ?? 0), restante)
    asignado.set(v.id, (asignado.get(v.id) ?? 0) + parte)
    restante -= parte
  }
  return asignado
}

/**
 * Monto que los pagos cubren de un viaje: suma de lo que cada pago asociado le asigna con `repartirPago`.
 * `viajesPorId` debe incluir todos los viajes de esos pagos.
 */
export function montoCubiertoViaje(
  viajeId: string,
  pagos: readonly Pick<PagoRecibido, 'monto' | 'viaje_ids'>[],
  viajesPorId: ReadonlyMap<string, ViajeCobrable>,
): number {
  let cubierto = 0
  for (const p of pagos) {
    if (!p.viaje_ids.includes(viajeId)) continue
    const viajes = p.viaje_ids.map((id) => viajesPorId.get(id)).filter((v): v is ViajeCobrable => v !== undefined)
    cubierto += repartirPago(p.monto, viajes).get(viajeId) ?? 0
  }
  return cubierto
}

/**
 * Estado de pago de un viaje: pagado si se cobró en efectivo al completarlo o si los pagos asociados cubren
 * todo su Pago Móvil (un pago parcial lo deja pendiente).
 */
export function estadoPagoViaje(
  viaje: Pick<Viaje, 'estado' | 'medio_pago' | 'pago_movil'>,
  montoCubierto: number,
): EstadoPago {
  if (viaje.estado === 'completado' && viaje.medio_pago === 'efectivo') return 'pagado'
  if (montoCubierto <= 0) return 'pendiente'
  return montoCubierto >= (viaje.pago_movil ?? 0) ? 'pagado' : 'pendiente'
}
