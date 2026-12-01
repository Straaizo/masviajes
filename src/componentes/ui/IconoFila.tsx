import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { coloresConcepto, type Concepto } from './conceptos'

/** Círculo 40×40 con el icono en el color del concepto. Para FilaLista.icono. */
export function IconoFila({ icono: Icono, concepto = 'neutro', className }: { icono: LucideIcon; concepto?: Concepto; className?: string }) {
  const color = coloresConcepto[concepto]
  return (
    <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-full', color.suave, color.texto, className)}>
      <Icono size={20} strokeWidth={2} />
    </span>
  )
}
