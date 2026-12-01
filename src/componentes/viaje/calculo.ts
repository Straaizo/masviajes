import { ETIQUETAS_MEDIO_PAGO } from '@/lib/etiquetas'
import { formatearCLP } from '@/lib/formato'
import { calcularCobroViaje, minutosEntreInstantes, type ResultadoCobroViaje } from '@/lib/tarifas'
import type { Configuracion, MedioPago, PagoRecibido, Tarifa, Viaje } from '@/tipos/modelo'
import type { EstadoInsigniaPago } from './InsigniaPago'
import type { EventoViaje } from './LineaTiempoViaje'

/* Utilidades de presentación compartidas por los componentes de viaje (sin acceso a datos). */

/** 32 → "32 min" · 72 → "1 h 12 min" · 120 → "2 h" */
export function formatearDuracion(minutos: number): string {
  const m = Math.max(0, Math.round(minutos))
  if (m <= 60) return `${m} min`
  const h = Math.floor(m / 60)
  const resto = m % 60
  return resto === 0 ? `${h} h` : `${h} h ${resto} min`
}

/** Detalle de una tarifa para selects (el modelo ya va en la etiqueta): "$2.100 + $720/km + $150/min" · "45 min incluidos · $230/min extra". */
export function detalleTarifa(tarifa: Tarifa): string {
  if (tarifa.modelo === 'variable')
    return `${formatearCLP(tarifa.bajada)} base + ${formatearCLP(tarifa.costo_km)} por km + ${formatearCLP(tarifa.costo_minuto)} por minuto`
  return `${tarifa.minutos_incluidos} min incluidos · ${formatearCLP(tarifa.costo_minuto_extra)}/min extra`
}

/** Minutos entre inicio_at y fin_at de un viaje; null si falta alguno. */
export function minutosDeViaje(viaje: Pick<Viaje, 'inicio_at' | 'fin_at'>): number | null {
  if (!viaje.inicio_at || !viaje.fin_at) return null
  return minutosEntreInstantes(viaje.inicio_at, viaje.fin_at)
}

/**
 * Cálculo de un viaje ya guardado, para `TarjetaCalculoViaje modo="lectura"` (detalles A6 y C3).
 * Respeta los montos a mano guardados (`monto_manual` / `valor_manual`).
 */
export function calcularCobroDeViaje(
  viaje: Pick<
    Viaje,
    'inicio_at' | 'fin_at' | 'km' | 'peaje' | 'estacionamiento' | 'nombre_pasajero' | 'pago_movil' | 'valor' | 'monto_manual' | 'valor_manual'
  >,
  tarifa: Tarifa | null | undefined,
  config: Pick<Configuracion, 'comision_conductor_pct_defecto'>,
): ResultadoCobroViaje {
  return calcularCobroViaje({
    tarifa: tarifa ?? null,
    config,
    km: viaje.km ?? 0,
    minutos: minutosDeViaje(viaje) ?? 0,
    peaje: viaje.peaje,
    estacionamiento: viaje.estacionamiento,
    nombre_pasajero: viaje.nombre_pasajero,
    pago_movil_manual: viaje.monto_manual ? viaje.pago_movil : null,
    valor_manual: viaje.valor_manual ? viaje.valor : null,
  })
}

/** Eventos para `LineaTiempoViaje` a partir de un viaje y sus pagos (orden cronológico). */
export function eventosDeViaje(
  viaje: Pick<Viaje, 'creado_at' | 'inicio_at' | 'fin_at' | 'estado' | 'actualizado_at' | 'motivo_cancelacion' | 'origen_registro'> &
    Partial<Pick<Viaje, 'historial'>>,
  pagos: readonly Pick<PagoRecibido, 'creado_at' | 'monto' | 'origen'>[] = [],
): EventoViaje[] {
  const eventos: EventoViaje[] = [
    { tipo: 'creado', fecha: viaje.creado_at, detalle: viaje.origen_registro === 'conductor' ? 'Registrado por el conductor' : 'Desde despacho' },
  ]
  if (viaje.inicio_at && viaje.origen_registro === 'despacho') eventos.push({ tipo: 'iniciado', fecha: viaje.inicio_at })
  if (viaje.fin_at && viaje.origen_registro === 'despacho') eventos.push({ tipo: 'terminado', fecha: viaje.fin_at })
  for (const c of viaje.historial ?? []) eventos.push({ tipo: 'cambio', fecha: c.at, detalle: c.texto })
  if (viaje.estado === 'completado') eventos.push({ tipo: 'completado', fecha: viaje.actualizado_at })
  for (const p of pagos) eventos.push({ tipo: 'pagado', fecha: p.creado_at, detalle: `${formatearCLP(p.monto)} · ${p.origen}` })
  if (viaje.estado === 'cancelado')
    eventos.push({ tipo: 'cancelado', fecha: viaje.actualizado_at, detalle: viaje.motivo_cancelacion ?? undefined })
  return eventos.sort((a, b) => a.fecha.localeCompare(b.fecha))
}

/** Texto exacto de la insignia (útil para exportar o anunciar). */
export function textoInsigniaPago({ estado, medio, faltante, dias }: {
  estado: EstadoInsigniaPago
  medio?: MedioPago
  faltante?: number
  dias?: number
}): string {
  if (estado === 'parcial') return faltante !== undefined ? `Parcial · faltan ${formatearCLP(faltante)}` : 'Parcial'
  let texto = estado === 'pagado' ? 'Pagado' : 'Por cobrar'
  if (estado === 'pagado' && (medio === 'efectivo' || medio === 'transferencia')) texto += ` · ${ETIQUETAS_MEDIO_PAGO[medio]}`
  if (estado === 'pendiente' && medio === 'transferencia') texto += ` · ${ETIQUETAS_MEDIO_PAGO.transferencia}`
  if (estado === 'pendiente' && dias !== undefined) texto += ` · ${dias} ${dias === 1 ? 'día' : 'días'}`
  return texto
}
