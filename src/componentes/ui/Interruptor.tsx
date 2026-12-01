import { useId } from 'react'
import { cn } from '@/lib/cn'

export interface InterruptorProps {
  etiqueta: string
  descripcion?: string
  activo: boolean
  alCambiar: (activo: boolean) => void
  deshabilitado?: boolean
  /** Color del riel activo (default tiempo) */
  concepto?: 'tiempo' | 'tag' | 'combustible'
  className?: string
}

const rieles = { tiempo: 'bg-primario', tag: 'bg-tag', combustible: 'bg-combustible' } as const

/** Switch accesible: toda la fila (etiqueta + descripción + riel) es el área táctil. */
export function Interruptor({
  etiqueta,
  descripcion,
  activo,
  alCambiar,
  deshabilitado,
  concepto = 'tiempo',
  className,
}: InterruptorProps) {
  const id = useId()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-labelledby={`${id}-et`}
      aria-describedby={descripcion ? `${id}-desc` : undefined}
      disabled={deshabilitado}
      onClick={() => alCambiar(!activo)}
      className={cn(
        'flex min-h-14 w-full items-center gap-4 rounded-input py-2 text-left',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span id={`${id}-et`} className="text-base font-semibold text-texto">
          {etiqueta}
        </span>
        {descripcion && (
          <span id={`${id}-desc`} className="text-sm text-texto-2">
            {descripcion}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full transition-colors',
          activo ? rieles[concepto] : 'bg-borde-input',
        )}
      >
        <span
          className={cn(
            'absolute left-0.5 size-7 rounded-full bg-white shadow-sm transition-transform',
            activo && 'translate-x-5',
          )}
        />
      </span>
    </button>
  )
}
