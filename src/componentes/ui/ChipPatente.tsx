import { cn } from '@/lib/cn'
import { formatearPatente } from '@/lib/formato'

export function ChipPatente({
  patente,
  compacto = false,
  className,
}: {
  patente: string
  /** Variante para tablas: h-6, px-1.5, text-xs */
  compacto?: boolean
  className?: string
}) {
  return (
    <span
      aria-label={`Patente ${patente}`}
      className={cn(
        'inline-flex items-center rounded-md bg-logo-mas font-bold tracking-wider whitespace-nowrap text-tinta',
        compacto ? 'h-6 px-1.5 text-xs tabular-nums' : 'cifras px-2 py-0.5 text-sm',
        className,
      )}
    >
      {formatearPatente(patente)}
    </span>
  )
}
