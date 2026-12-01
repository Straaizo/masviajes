import { Check, Minus } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface CasillaProps {
  etiqueta: ReactNode
  marcada: boolean
  alCambiar: (marcada: boolean) => void
  /** Estado mixto ("seleccionar todas" con selección parcial) */
  indeterminada?: boolean
  descripcion?: ReactNode
  deshabilitada?: boolean
  /** Deja la etiqueta solo para lectores de pantalla (celdas de tabla); el área táctil sigue siendo 44×44 */
  etiquetaOculta?: boolean
  id?: string
  name?: string
  className?: string
}

/** Checkbox nativo con cuadro de 22 px (radio 6); toda la fila (≥ 44 px) es el área táctil. */
export function Casilla({
  etiqueta,
  marcada,
  alCambiar,
  indeterminada = false,
  descripcion,
  deshabilitada,
  etiquetaOculta,
  id,
  name,
  className,
}: CasillaProps) {
  const idGenerado = useId()
  const idCampo = id ?? idGenerado
  const activa = marcada || indeterminada

  return (
    <label
      htmlFor={idCampo}
      className={cn(
        'flex min-h-tactil cursor-pointer items-center gap-3',
        etiquetaOculta && 'min-w-tactil justify-center',
        deshabilitada && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input
        ref={(el) => {
          if (el) el.indeterminate = indeterminada
        }}
        id={idCampo}
        name={name}
        type="checkbox"
        checked={marcada}
        disabled={deshabilitada}
        aria-labelledby={`${idCampo}-et`}
        aria-describedby={descripcion ? `${idCampo}-desc` : undefined}
        onChange={(e) => alCambiar(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          'grid size-[22px] shrink-0 place-items-center rounded-[6px] border-2 transition-colors',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primario',
          activa ? 'border-primario bg-primario text-white' : 'border-borde-input bg-superficie',
        )}
      >
        {indeterminada ? (
          <Minus size={16} strokeWidth={2} />
        ) : marcada ? (
          <Check size={16} strokeWidth={2} />
        ) : null}
      </span>
      <span className={cn(etiquetaOculta ? 'sr-only' : 'flex min-w-0 flex-1 flex-col py-2')}>
        <span id={`${idCampo}-et`} className={cn(!etiquetaOculta && 'text-base text-texto')}>
          {etiqueta}
        </span>
        {descripcion && (
          <span id={`${idCampo}-desc`} className="text-sm text-texto-2">
            {descripcion}
          </span>
        )}
      </span>
    </label>
  )
}
