import { cn } from '@/lib/cn'
import { useNavegacionRadio } from './useNavegacionRadio'

export interface OpcionSegmento<T extends string> {
  valor: T
  etiqueta: string
}

export interface ControlSegmentadoProps<T extends string> {
  etiqueta: string
  opciones: readonly OpcionSegmento<T>[]
  valor: T
  alCambiar: (valor: T) => void
  className?: string
}

/** Opciones excluyentes: role="radiogroup" + role="radio" aria-checked, flechas para moverse (problema 5.23). */
export function ControlSegmentado<T extends string>({
  etiqueta,
  opciones,
  valor,
  alCambiar,
  className,
}: ControlSegmentadoProps<T>) {
  const { indiceTab, alTeclear, registrar } = useNavegacionRadio(
    opciones.map((o) => o.valor),
    valor,
    alCambiar,
  )
  return (
    <div role="radiogroup" aria-label={etiqueta} className={cn('flex gap-1 rounded-input bg-segmento p-1', className)}>
      {opciones.map((op, i) => {
        const activo = op.valor === valor
        return (
          <button
            key={op.valor}
            ref={registrar(i)}
            type="button"
            role="radio"
            aria-checked={activo}
            tabIndex={i === indiceTab ? 0 : -1}
            onClick={() => alCambiar(op.valor)}
            onKeyDown={(e) => alTeclear(e, i)}
            className={cn(
              'h-tactil flex-1 rounded-segmento px-3 text-sm font-semibold whitespace-nowrap transition-colors',
              activo ? 'bg-superficie text-primario shadow-xs' : 'text-etiqueta hover:text-texto',
            )}
          >
            {op.etiqueta}
          </button>
        )
      })}
    </div>
  )
}
