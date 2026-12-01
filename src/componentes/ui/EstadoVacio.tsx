import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { coloresConcepto, type Concepto } from './conceptos'

export interface EstadoVacioProps {
  icono: LucideIcon
  /** "Aún no tienes viajes" */
  titulo: string
  descripcion?: string
  /** Normalmente un BotonEnlace */
  accion?: ReactNode
  /** Color del círculo del icono (default neutro) */
  concepto?: Concepto
  /** Horizontal y sin acción grande, para usar dentro de una tarjeta */
  compacta?: boolean
  className?: string
}

export function EstadoVacio({
  icono: Icono,
  titulo,
  descripcion,
  accion,
  concepto = 'neutro',
  compacta,
  className,
}: EstadoVacioProps) {
  const color = coloresConcepto[concepto]
  const circulo = (
    <span aria-hidden="true" className={cn('grid size-14 shrink-0 place-items-center rounded-full', color.suave, color.texto)}>
      <Icono size={24} strokeWidth={2} />
    </span>
  )

  if (compacta) {
    return (
      <div className={cn('flex items-center gap-3 py-2', className)}>
        {circulo}
        <div className="min-w-0 flex-1">
          <p className="font-titulo text-base font-semibold">{titulo}</p>
          {descripcion && <p className="text-sm text-texto-2">{descripcion}</p>}
        </div>
        {accion}
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col items-center gap-3 px-4 py-10 text-center', className)}>
      {circulo}
      <p className="font-titulo text-base font-semibold">{titulo}</p>
      {descripcion && <p className="max-w-[320px] text-sm text-texto-2">{descripcion}</p>}
      {accion && <div className="mt-2">{accion}</div>}
    </div>
  )
}
