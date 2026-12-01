import { Minus, Plus } from 'lucide-react'
import { useId, useState, type FocusEvent, type Ref } from 'react'
import { cn } from '@/lib/cn'
import { clasesEtiqueta } from './estilos'
import { MensajeCampo } from './MensajeCampo'

export interface StepperProps {
  etiqueta: string
  valor: number
  alCambiar: (valor: number) => void
  /** Default 0 */
  min?: number
  max?: number
  /** Texto a la derecha del número ("pasajeros") */
  unidad?: string
  /** aria-label del botón − (default "Quitar uno") */
  etiquetaQuitar?: string
  /** aria-label del botón + (default "Agregar uno") */
  etiquetaAgregar?: string
  error?: string
  ayuda?: string
  deshabilitado?: boolean
  id?: string
  /** Ref del input central (foco al primer error) */
  ref?: Ref<HTMLInputElement>
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void
  className?: string
}

/** Contador entero de 52 px con botones − / + de 44×44 e input central numérico (role="group"). */
export function Stepper({
  etiqueta,
  valor,
  alCambiar,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  unidad,
  etiquetaQuitar = 'Quitar uno',
  etiquetaAgregar = 'Agregar uno',
  error,
  ayuda,
  deshabilitado,
  id,
  ref,
  onBlur,
  className,
}: StepperProps) {
  const idGenerado = useId()
  const idCampo = id ?? idGenerado
  const [texto, setTexto] = useState<string | null>(null)
  const limitar = (n: number) => Math.min(max, Math.max(min, n))

  function alSalir(e: FocusEvent<HTMLInputElement>) {
    if (texto !== null) {
      const n = Number.parseInt(texto, 10)
      if (Number.isFinite(n) && limitar(n) !== valor) alCambiar(limitar(n))
    }
    setTexto(null)
    onBlur?.(e)
  }

  const boton =
    'grid size-tactil shrink-0 place-items-center rounded-[10px] text-primario transition-colors hover:bg-primario-suave disabled:cursor-not-allowed disabled:text-texto-2 disabled:opacity-50 disabled:hover:bg-transparent'

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={idCampo} id={`${idCampo}-et`} className={clasesEtiqueta}>
        {etiqueta}
      </label>
      <div
        role="group"
        aria-labelledby={`${idCampo}-et`}
        className={cn(
          'flex h-input items-center gap-2 rounded-input border bg-superficie px-1 has-[input:focus]:ring-2 has-[input:focus]:ring-primario',
          error ? 'border-2 border-peligro' : 'border-borde-input',
          deshabilitado && 'opacity-50',
        )}
      >
        <button
          type="button"
          aria-label={etiquetaQuitar}
          aria-controls={idCampo}
          disabled={deshabilitado || valor <= min}
          onClick={() => alCambiar(limitar(valor - 1))}
          className={boton}
        >
          <Minus aria-hidden="true" size={20} strokeWidth={2} />
        </button>
        <div className="flex min-w-0 flex-1 items-baseline justify-center gap-1.5">
          <input
            ref={ref}
            id={idCampo}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            disabled={deshabilitado}
            value={texto ?? String(valor)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error || ayuda ? `${idCampo}-desc` : undefined}
            onFocus={() => setTexto(String(valor))}
            onChange={(e) => {
              const limpio = e.target.value.replace(/\D/g, '').slice(0, 4)
              setTexto(limpio)
              const n = Number.parseInt(limpio, 10)
              if (Number.isFinite(n) && n >= min && n <= max) alCambiar(n)
            }}
            onBlur={alSalir}
            className={cn(
              'cifras h-10 min-w-0 bg-transparent text-center text-lg font-semibold text-texto outline-hidden',
              unidad ? 'w-12' : 'w-full',
            )}
          />
          {unidad && (
            <span aria-hidden="true" className="text-sm text-texto-2">
              {unidad}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={etiquetaAgregar}
          aria-controls={idCampo}
          disabled={deshabilitado || valor >= max}
          onClick={() => alCambiar(limitar(valor + 1))}
          className={boton}
        >
          <Plus aria-hidden="true" size={20} strokeWidth={2} />
        </button>
      </div>
      <MensajeCampo id={`${idCampo}-desc`} error={error} ayuda={ayuda} />
    </div>
  )
}
