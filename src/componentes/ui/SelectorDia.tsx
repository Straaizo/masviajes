import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatearFecha } from '@/lib/formato'
import { desplazarFechaIso, fechaDesdeIso, hoyIso } from '@/lib/periodo'

export interface SelectorDiaProps {
  /** 'YYYY-MM-DD' */
  valor: string
  alCambiar: (valor: string) => void
  /** Día de hoy 'YYYY-MM-DD' (default: hoy local; útil en pruebas) */
  hoy?: string
  className?: string
}

function nombreRelativo(valor: string, hoy: string): string | null {
  if (valor === hoy) return 'Hoy'
  if (valor === desplazarFechaIso(hoy, 1)) return 'Mañana'
  if (valor === desplazarFechaIso(hoy, -1)) return 'Ayer'
  return null
}

/** "‹ Hoy · Viernes 27 de noviembre ›" con botón "Hoy" cuando el día elegido no es hoy. */
export function SelectorDia({ valor, alCambiar, hoy = hoyIso(), className }: SelectorDiaProps) {
  const relativo = nombreRelativo(valor, hoy)
  const largo = formatearFecha(fechaDesdeIso(valor))
  const flecha =
    'grid size-tactil shrink-0 place-items-center rounded-[10px] text-etiqueta transition-colors hover:bg-fondo'

  return (
    <div role="group" aria-label="Día" className={cn('flex items-center gap-2', className)}>
      <div className="flex h-input min-w-0 flex-1 items-center gap-1 rounded-input border border-borde-input bg-superficie px-1">
        <button type="button" aria-label="Día anterior" onClick={() => alCambiar(desplazarFechaIso(valor, -1))} className={flecha}>
          <ChevronLeft aria-hidden="true" size={20} strokeWidth={2} />
        </button>
        <p aria-live="polite" className="flex min-w-0 flex-1 flex-col items-center text-center leading-tight">
          <span className="truncate font-semibold text-texto">{relativo ?? largo}</span>
          {relativo && <span className="truncate text-xs text-texto-2">{largo}</span>}
        </p>
        <button type="button" aria-label="Día siguiente" onClick={() => alCambiar(desplazarFechaIso(valor, 1))} className={flecha}>
          <ChevronRight aria-hidden="true" size={20} strokeWidth={2} />
        </button>
      </div>
      {valor !== hoy && (
        <button
          type="button"
          onClick={() => alCambiar(hoy)}
          className="h-tactil shrink-0 rounded-input border border-borde bg-superficie px-4 text-sm font-semibold text-primario hover:bg-primario-suave"
        >
          Hoy
        </button>
      )}
    </div>
  )
}
