import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import type { Viaje } from '@/tipos/modelo'
import { Cronometro } from './Cronometro'

/** Alto de la barra (px): el layout lo suma al espacio inferior reservado. */
export const ALTO_BARRA_VIAJE = 56

/**
 * Barra azul fija sobre la NavInferior (< lg) mientras hay un viaje en curso (spec 2.1).
 * El layout la oculta en las pantallas de flujo y en la propia pantalla del viaje.
 */
export function BarraViajeEnCurso({ viaje }: { viaje: Pick<Viaje, 'id' | 'codigo' | 'inicio_at' | 'fin_at'> }) {
  const terminado = !!viaje.fin_at
  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--spacing-nav)+env(safe-area-inset-bottom))] z-30 lg:hidden">
      <Link
        to={terminado ? `/app/viajes/${viaje.id}/completar` : `/app/viajes/${viaje.id}/en-curso`}
        className="sobre-oscuro mx-auto flex h-14 max-w-[640px] items-center gap-3 bg-primario px-5 text-white hover:bg-primario-hover focus-visible:outline-offset-[-3px]"
      >
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-white motion-safe:animate-pulse" />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
          {terminado ? 'Por completar' : 'En curso'} · <span className="cifras">{viaje.codigo}</span>
        </span>
        <Cronometro viaje={viaje} className="text-base font-bold" />
        <span className="inline-flex shrink-0 items-center text-sm font-semibold">
          {terminado ? 'Completar' : 'Volver al viaje'}
          <ChevronRight aria-hidden="true" size={20} strokeWidth={2} />
        </span>
      </Link>
    </div>
  )
}
