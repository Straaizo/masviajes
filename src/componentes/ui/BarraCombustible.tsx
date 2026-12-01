import { cn } from '@/lib/cn'
import { porcentajeNivel } from '@/lib/combustible'

export interface BarraCombustibleProps {
  /** Nivel 0–1 */
  nivel: number
  etiqueta?: string
  /** Fondo sobre el que se dibuja: riel tinta-2 en oscuro, segmento en claro (default oscuro) */
  sobre?: 'oscuro' | 'claro'
  className?: string
}

export function BarraCombustible({ nivel, etiqueta = 'Combustible', sobre = 'oscuro', className }: BarraCombustibleProps) {
  const porcentaje = porcentajeNivel(nivel)
  return (
    <div
      role="meter"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={porcentaje}
      aria-valuetext={`${porcentaje}%`}
      className={cn('h-2 w-full overflow-hidden rounded-full', sobre === 'oscuro' ? 'bg-tinta-2' : 'bg-segmento', className)}
    >
      <div className="h-full rounded-full bg-combustible-barra" style={{ width: `${porcentaje}%` }} />
    </div>
  )
}
