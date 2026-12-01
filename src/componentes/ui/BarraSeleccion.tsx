import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface BarraSeleccionProps {
  cantidad: number
  /** "Suma $84.300" */
  resumen?: ReactNode
  /** Botones (Boton tamano="normal") */
  acciones: ReactNode
  alLimpiar: () => void
  /** Sustantivo para el conteo (default "seleccionado"/"seleccionados") */
  textoCantidad?: (cantidad: number) => string
  className?: string
}

const textoPorDefecto = (n: number) => (n === 1 ? '1 seleccionado' : `${n} seleccionados`)

/**
 * Barra tinta que aparece al seleccionar filas (no se renderiza con 0). En móvil va fija al borde inferior
 * (reemplaza a BarraAccionFija); desde lg queda pegada al final del contenido (sticky bottom).
 */
export function BarraSeleccion({ cantidad, resumen, acciones, alLimpiar, textoCantidad = textoPorDefecto, className }: BarraSeleccionProps) {
  if (cantidad <= 0) return null
  return (
    <div
      role="region"
      aria-label="Selección"
      className={cn(
        'sobre-oscuro fixed inset-x-0 bottom-0 z-30 bg-tinta px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] text-white',
        'lg:sticky lg:bottom-4 lg:rounded-tarjeta lg:px-4 lg:pb-3 lg:shadow-lg',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            aria-label="Limpiar selección"
            onClick={alLimpiar}
            className="grid size-tactil shrink-0 place-items-center rounded-input text-sobre-oscuro hover:bg-tinta-2 hover:text-white"
          >
            <X aria-hidden="true" size={20} strokeWidth={2} />
          </button>
          <p className="min-w-0 text-sm" aria-live="polite">
            <span className="font-semibold">{textoCantidad(cantidad)}</span>
            {resumen && <span className="text-sobre-oscuro"> · {resumen}</span>}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">{acciones}</div>
      </div>
    </div>
  )
}
