import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { coloresConcepto, type Concepto } from './conceptos'

export interface TarjetaDatoProps {
  etiqueta: string
  valor: string
  unidad?: string
  concepto?: Concepto
  icono?: ReactNode
  /** Dato secundario bajo la cifra (variación, "2 pórticos") */
  detalle?: ReactNode
  /** Insignia junto a la etiqueta ("▲ 12 %") */
  insignia?: ReactNode
  /** Contenido extra al pie (mini gráfico, barra de estados) */
  pie?: ReactNode
  /** Muestra esqueleto en lugar de la cifra */
  cargando?: boolean
  /** 'tinta' = KPI destacado ("Por cobrar"), se pinta en cobalto; default 'clara' */
  variante?: 'clara' | 'tinta'
  /** Ruta: toda la tarjeta es un enlace */
  a?: string
  className?: string
}

/** Indicador: etiqueta, cifra grande y detalle; flota sobre el fondo. */
export function TarjetaDato({
  etiqueta,
  valor,
  unidad,
  concepto = 'neutro',
  icono,
  detalle,
  insignia,
  pie,
  cargando,
  variante = 'clara',
  a,
  className,
}: TarjetaDatoProps) {
  const destacada = variante === 'tinta'
  const color = coloresConcepto[concepto]
  const clases = cn(
    'group flex min-h-[148px] flex-col rounded-tarjeta p-5 transition-[transform,box-shadow] duration-200',
    destacada ? 'sobre-oscuro bg-primario text-white shadow-destacada' : 'bg-superficie shadow-tarjeta',
    a && 'hover:-translate-y-0.5',
    className,
  )
  const contenido = (
    <>
      <div className="flex items-center gap-2">
        {icono && (
          <span aria-hidden="true" className={cn('shrink-0', destacada ? 'text-white/80' : color.texto)}>
            {icono}
          </span>
        )}
        <span className={cn('min-w-0 flex-1 text-sm font-medium', destacada ? 'text-white/85' : 'text-texto-2')}>{etiqueta}</span>
      </div>
      {cargando ? (
        <span aria-label="Cargando" className={cn('mt-4 block h-9 w-32 rounded-lg motion-safe:animate-pulse', destacada ? 'bg-white/20' : 'bg-segmento')} />
      ) : (
        <p className="mt-3 flex items-baseline gap-1">
          <span className={cn('cifras text-[22px] leading-7 font-semibold sm:text-[30px] sm:leading-9', destacada ? 'text-white' : 'text-texto')}>
            {valor}
          </span>
          {unidad && <span className={cn('text-sm', destacada ? 'text-white/80' : 'text-texto-2')}>{unidad}</span>}
        </p>
      )}
      <div className="mt-auto flex items-end gap-2 pt-3">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          {insignia}
          {pie}
          {detalle && <p className={cn('text-sm', destacada ? 'text-white/85' : 'text-texto-2')}>{detalle}</p>}
        </div>
        {/* Flecha al pie: indica que la tarjeta abre otra pantalla sin quitarle ancho a la etiqueta */}
        {a && (
          <span
            aria-hidden="true"
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-full transition-colors',
              destacada ? 'bg-white/20 text-white group-hover:bg-white/30' : 'bg-segmento text-texto group-hover:bg-tinta group-hover:text-white',
            )}
          >
            <ArrowUpRight size={16} strokeWidth={2} />
          </span>
        )}
      </div>
    </>
  )

  if (a)
    return (
      <Link to={a} className={clases}>
        {contenido}
      </Link>
    )
  return <div className={clases}>{contenido}</div>
}
