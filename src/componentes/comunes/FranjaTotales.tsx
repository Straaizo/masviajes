import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface DatoTotal {
  etiqueta: string
  valor: string
  /** Color del concepto para la cifra (texto) */
  tono?: 'tag' | 'combustible' | 'tiempo' | 'alerta'
}

const tonos = { tag: 'text-tag', combustible: 'text-combustible', tiempo: 'text-primario', alerta: 'text-alerta' } as const

/** Franja de totales del filtro: "152 cargas · 4.210,6 L · $4.546.200". */
export function FranjaTotales({ datos, className, children }: { datos: readonly DatoTotal[]; className?: string; children?: ReactNode }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-wrap items-center gap-x-6 gap-y-2 rounded-tarjeta bg-superficie shadow-tarjeta px-4 py-3', className)}
    >
      <dl className="flex flex-wrap gap-x-6 gap-y-2">
        {datos.map((d) => (
          <div key={d.etiqueta} className="flex items-baseline gap-2">
            <dt className="text-sm text-texto-2">{d.etiqueta}</dt>
            <dd className={cn('cifras text-lg font-semibold', d.tono ? tonos[d.tono] : 'text-texto')}>{d.valor}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  )
}
