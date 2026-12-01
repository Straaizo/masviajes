import { cn } from '@/lib/cn'
import { formatearCronometro } from '@/lib/formato'
import { duracionHablada } from '@/lib/texto'
import type { Viaje } from '@/tipos/modelo'
import { useSegundosViaje } from './useSegundosViaje'

/**
 * Cronómetro "00:23:10" con role="timer" (sin aria-live). El aria-label se expresa en minutos
 * para que el lector no lo anuncie cada segundo.
 */
export function Cronometro({ viaje, className }: { viaje: Pick<Viaje, 'inicio_at' | 'fin_at'>; className?: string }) {
  const segundos = useSegundosViaje(viaje)
  const minutosEnteros = Math.floor(segundos / 60) * 60
  return (
    <span role="timer" aria-label={`${duracionHablada(minutosEnteros)} ${viaje.fin_at ? 'de viaje' : 'en curso'}`} className={cn('cifras', className)}>
      <span aria-hidden="true">{formatearCronometro(segundos)}</span>
    </span>
  )
}
