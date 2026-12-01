import type { LucideIcon } from 'lucide-react'
import { coloresConcepto, type Concepto } from '@/componentes/ui'
import { cn } from '@/lib/cn'

/** Dato pequeño con icono de concepto (Km, Minutos, Peaje) para los detalles de viaje. */
export function MiniDato({
  icono: Icono,
  etiqueta,
  valor,
  concepto = 'neutro',
  className,
}: {
  icono: LucideIcon
  etiqueta: string
  valor: string
  concepto?: Concepto
  className?: string
}) {
  const color = coloresConcepto[concepto]
  return (
    <div className={cn('flex min-w-0 flex-col gap-1 rounded-tarjeta bg-superficie shadow-tarjeta p-3', className)}>
      <dt className={cn('flex items-center gap-1.5 text-xs font-semibold', color.texto)}>
        <Icono aria-hidden="true" size={16} strokeWidth={2} className="shrink-0" />
        {etiqueta}
      </dt>
      <dd title={valor} className="cifras truncate text-base font-semibold text-texto min-[400px]:text-lg">{valor}</dd>
    </div>
  )
}
