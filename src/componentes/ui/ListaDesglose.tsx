import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { coloresConcepto, coloresConceptoOscuro, type Concepto } from './conceptos'

export interface FilaDesglose {
  etiqueta: ReactNode
  /** Monto ya formateado ("$13.248", "—") */
  valor: string
  /** Punto de 8 px y etiqueta en el color del concepto */
  concepto?: Concepto
  /** Fila de total: texto 16/20 semibold con línea superior */
  destacado?: boolean
  /** Sangría de 16 px (subítems) */
  sangria?: boolean
  /** Texto para lectores de pantalla en lugar de la etiqueta visible ("18,4 kilómetros por 720 pesos") */
  etiquetaAccesible?: string
  /** Clave estable (default: índice) */
  clave?: string
}

export interface ListaDesgloseProps {
  filas: readonly FilaDesglose[]
  /** Colores para superficies tinta */
  sobreOscuro?: boolean
  className?: string
}

/** Desglose etiqueta → monto como <dl> de 2 columnas; montos en cifras a la derecha. */
export function ListaDesglose({ filas, sobreOscuro = false, className }: ListaDesgloseProps) {
  return (
    <dl className={cn('flex flex-col gap-2', className)}>
      {filas.map((f, i) => {
        const color = f.concepto ? (sobreOscuro ? coloresConceptoOscuro[f.concepto] : coloresConcepto[f.concepto]) : null
        return (
          <div
            key={f.clave ?? i}
            className={cn(
              'flex items-baseline justify-between gap-4',
              f.sangria && 'pl-4',
              f.destacado && cn('mt-1 border-t pt-3', sobreOscuro ? 'border-tinta-2' : 'border-borde'),
            )}
          >
            <dt
              className={cn(
                'flex min-w-0 items-center gap-2',
                f.destacado ? 'text-base font-semibold' : 'text-sm',
                color ? color.texto : sobreOscuro ? (f.destacado ? 'text-white' : 'text-sobre-oscuro') : f.destacado ? 'text-texto' : 'text-texto-2',
              )}
            >
              {color && <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', color.solido)} />}
              {f.etiquetaAccesible ? (
                <>
                  <span aria-hidden="true">{f.etiqueta}</span>
                  <span className="sr-only">{f.etiquetaAccesible}</span>
                </>
              ) : (
                f.etiqueta
              )}
            </dt>
            <dd
              className={cn(
                'cifras shrink-0 text-right',
                f.destacado ? 'text-xl font-semibold' : 'text-sm',
                sobreOscuro ? 'text-white' : 'text-texto',
              )}
            >
              {f.valor}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
