import { useEffect } from 'react'
import { horaReferencia } from '@/lib/pagos'
import { hoyIso } from '@/lib/periodo'
import { minutosDelDia } from '@/lib/tarifas'
import type { Empresa, Viaje } from '@/tipos/modelo'

/** "Luis Herrera" → "Luis" */
export function primerNombre(nombre: string | undefined): string {
  return nombre?.trim().split(/\s+/)[0] ?? ''
}

/** Nombre de empresa para mostrar: "Particular" para la empresa especial. */
export function nombreEmpresa(empresa: Pick<Empresa, 'nombre' | 'tipo'> | undefined): string {
  if (!empresa) return 'Sin empresa'
  return empresa.tipo === 'particular' ? 'Particular' : empresa.nombre
}

const CONECTORES = new Set(['del', 'de', 'los', 'las', 'la', 'el', 'y'])

/** "Agroindustrial del Maipo" → "Agroindustrial Maipo" · "Colegio Los Aromos" → "Colegio Aromos" (filas compactas). */
export function nombreEmpresaCorto(empresa: Pick<Empresa, 'nombre' | 'tipo'> | undefined): string {
  const palabras = nombreEmpresa(empresa).split(/\s+/)
  if (palabras.length <= 2) return palabras.join(' ')
  return palabras.filter((p) => !CONECTORES.has(p.toLowerCase())).slice(0, 2).join(' ')
}

/** Hora del viaje 'HH:mm' (inicio real o programada). */
export function horaDeViaje(viaje: Pick<Viaje, 'hora_programada' | 'inicio_at'>): string {
  return horaReferencia(viaje) || '—'
}

/**
 * Tiempo relativo a la hora programada: "en 25 min", "en 2 h", "atrasado 10 min", "mañana".
 * Se recalcula con `ahora` (refresco cada minuto en la pantalla).
 */
export function tiempoRelativo(viaje: Pick<Viaje, 'fecha' | 'hora_programada'>, ahora: Date): { texto: string; atrasado: boolean } | null {
  const programada = viaje.hora_programada ? minutosDelDia(viaje.hora_programada) : null
  if (programada === null) return null
  const hoy = hoyIso(ahora)
  if (viaje.fecha > hoy) return { texto: viaje.fecha === hoyIso(new Date(ahora.getTime() + 86_400_000)) ? 'mañana' : 'próximamente', atrasado: false }
  const diferencia = programada - (ahora.getHours() * 60 + ahora.getMinutes())
  const duracion = (m: number) => {
    if (m < 60) return `${m} min`
    const h = Math.floor(m / 60)
    const resto = m % 60
    return resto === 0 ? `${h} h` : `${h} h ${resto} min`
  }
  if (diferencia === 0) return { texto: 'ahora', atrasado: false }
  if (diferencia > 0) return { texto: `en ${duracion(diferencia)}`, atrasado: false }
  return { texto: `atrasado ${duracion(-diferencia)}`, atrasado: true }
}

/** document.title para pantallas que no usan EncabezadoPagina. */
export function useTituloPagina(titulo: string) {
  useEffect(() => {
    document.title = `${titulo} · +Viajes`
  }, [titulo])
}

/** Sufijo de los toasts de guardado sin conexión (spec 6.3). */
export function sufijoSinConexion(): string {
  return typeof navigator !== 'undefined' && !navigator.onLine ? ' · se sincronizará cuando vuelva la señal' : ''
}

/** El conductor puede corregir un viaje completado solo si es de hoy y sigue pendiente de pago. */
export function puedeEditarViaje(viaje: Pick<Viaje, 'estado' | 'fecha' | 'estado_pago'>): boolean {
  return viaje.estado === 'completado' && viaje.fecha === hoyIso() && viaje.estado_pago === 'pendiente'
}
