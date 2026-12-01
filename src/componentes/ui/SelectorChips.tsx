import { Check } from 'lucide-react'
import { useId } from 'react'
import { cn } from '@/lib/cn'
import { coloresConcepto, type Concepto } from './conceptos'
import { clasesEtiqueta } from './estilos'
import { MensajeCampo } from './MensajeCampo'
import { useNavegacionRadio } from './useNavegacionRadio'

export interface OpcionChip<T extends string> {
  valor: T
  etiqueta: string
  descripcion?: string
}

export interface SelectorChipsProps<T extends string> {
  etiqueta: string
  opciones: readonly OpcionChip<T>[]
  /** Selección única; null = nada elegido */
  valor: T | null
  alCambiar: (valor: T) => void
  /** Color del chip seleccionado (variante chip). Default tiempo */
  concepto?: Concepto
  error?: string
  /** Fuerza una grilla de n columnas (p. ej. 5 niveles, 4 combustibles) */
  columnas?: number
  /** 'chip' (formularios) o 'filtro' (pastillas con scroll horizontal, seleccionado en tinta) */
  variante?: 'chip' | 'filtro'
  /** Oculta visualmente la etiqueta (sigue siendo el nombre accesible) */
  ocultarEtiqueta?: boolean
  /** Solo filtro: bajo lg la fila con scroll llega al borde de la pantalla (contenedor con px-5) */
  aSangre?: boolean
  className?: string
}

/** Grupo de chips de selección única: role="radiogroup", flechas para moverse, Tab entra/sale. */
export function SelectorChips<T extends string>({
  etiqueta,
  opciones,
  valor,
  alCambiar,
  concepto = 'tiempo',
  error,
  columnas,
  variante = 'chip',
  ocultarEtiqueta,
  aSangre = false,
  className,
}: SelectorChipsProps<T>) {
  const id = useId()
  const { indiceTab, alTeclear, registrar } = useNavegacionRadio(
    opciones.map((o) => o.valor),
    valor,
    alCambiar,
  )
  const color = coloresConcepto[concepto]
  const esFiltro = variante === 'filtro'
  const enGrilla = columnas !== undefined && !esFiltro

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span id={`${id}-et`} className={cn(clasesEtiqueta, ocultarEtiqueta && 'sr-only')}>
        {etiqueta}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-et`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        className={cn(
          esFiltro && 'sin-barra flex snap-x gap-2 overflow-x-auto py-1',
          esFiltro && (aSangre ? '-mx-5 scroll-px-5 px-5 lg:-mx-1 lg:scroll-px-1 lg:px-1' : '-mx-1 px-1'),
          !esFiltro && (enGrilla ? 'grid gap-2' : 'flex flex-wrap gap-2'),
        )}
        style={enGrilla ? { gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` } : undefined}
      >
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
                'inline-flex min-h-tactil shrink-0 snap-start flex-col items-center justify-center px-3 text-sm font-semibold transition-colors',
                esFiltro
                  ? cn(
                      'rounded-full border px-4',
                      activo
                        ? 'border-tinta bg-tinta text-white'
                        : 'border-borde-input bg-superficie text-texto hover:bg-fondo',
                    )
                  : cn(
                      'rounded-input',
                      activo
                        ? cn('border-2', color.suave, color.borde, color.texto)
                        : 'border border-borde-input bg-superficie text-texto hover:bg-fondo',
                      op.descripcion && 'py-2',
                    ),
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                {activo && <Check aria-hidden="true" size={16} strokeWidth={2} />}
                {op.etiqueta}
              </span>
              {op.descripcion && !esFiltro && (
                <span className={cn('text-xs font-normal', activo ? color.texto : 'text-texto-2')}>
                  {op.descripcion}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <MensajeCampo id={`${id}-err`} error={error} />
    </div>
  )
}
