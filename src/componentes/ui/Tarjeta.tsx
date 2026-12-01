import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

export type TarjetaProps = ComponentProps<'div'> & {
  variante?: 'clara' | 'tinta'
}

export function Tarjeta({ variante = 'clara', className, ...resto }: TarjetaProps) {
  return (
    <div
      className={cn(
        'rounded-tarjeta p-4',
        variante === 'clara' ? 'bg-superficie shadow-tarjeta' : 'sobre-oscuro bg-tinta text-white',
        className,
      )}
      {...resto}
    />
  )
}
