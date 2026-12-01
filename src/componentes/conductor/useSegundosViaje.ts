import { useAhora } from '@/hooks/useAhora'
import { segundosViaje } from '@/lib/negocio'
import type { Viaje } from '@/tipos/modelo'

/** Segundos transcurridos del viaje (se refresca cada segundo mientras no termina). */
export function useSegundosViaje(viaje: Pick<Viaje, 'inicio_at' | 'fin_at'> | null | undefined): number {
  const ahora = useAhora(1000, !!viaje?.inicio_at && !viaje.fin_at)
  return viaje ? segundosViaje(viaje, ahora) : 0
}
