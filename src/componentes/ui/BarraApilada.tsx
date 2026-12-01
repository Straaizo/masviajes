import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import { coloresConcepto, type Concepto } from './conceptos'

export interface SegmentoBarra {
  etiqueta: string
  valor: number
  /** Cobrado = 'exito', Pendiente/Por cobrar = 'alerta', montos = 'dinero' */
  concepto: Concepto
  /** Se dibuja como pista vacía (lo que falta), no como color */
  vacio?: boolean
}

export interface BarraApiladaProps {
  segmentos: readonly SegmentoBarra[]
  /** Formato del monto en leyenda y aria-label (default CLP "$3.370") */
  formatear?: (valor: number) => string
  /** Oculta la leyenda */
  sinLeyenda?: boolean
  /** 80×8 px sin leyenda (celdas de tabla y filas) */
  mini?: boolean
  className?: string
}

/** Barra horizontal de proporciones (p. ej. cobrado vs pendiente) con leyenda "Cobrado $3.370 · 8%". */
export function BarraApilada({ segmentos, formatear = formatearCLP, sinLeyenda, mini, className }: BarraApiladaProps) {
  const total = segmentos.reduce((suma, s) => suma + Math.max(0, s.valor), 0)
  const porcentaje = (valor: number) => (total > 0 ? Math.round((Math.max(0, valor) / total) * 100) : 0)
  const descripcion = segmentos.map((s) => `${s.etiqueta} ${formatear(s.valor)} (${porcentaje(s.valor)}%)`).join(', ')

  const barra = (
    <div
      role="img"
      aria-label={descripcion}
      className={cn(
        'flex overflow-hidden rounded-full',
        mini ? cn('h-2 w-20 shrink-0 gap-px', className) : 'h-3 w-full gap-0.5',
        total > 0 && !mini && !segmentos.some((s) => s.vacio) ? 'bg-white' : 'bg-segmento',
      )}
    >
      {total > 0 &&
        segmentos
          .filter((s) => s.valor > 0)
          .map((s) => (
            <span
              key={s.etiqueta}
              className={cn('h-full', s.vacio ? 'bg-transparent' : coloresConcepto[s.concepto].solido)}
              style={{ flexGrow: s.valor, flexBasis: 0, minWidth: mini ? 2 : 4 }}
            />
          ))}
    </div>
  )

  if (mini) return barra

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {barra}
      {!sinLeyenda && (
        <ul aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {segmentos.map((s) => (
            <li key={s.etiqueta} className="flex items-center gap-2">
              <span className={cn('size-2.5 rounded-full', coloresConcepto[s.concepto].solido)} />
              <span className="text-texto-2">{s.etiqueta}</span>
              <span className="cifras font-semibold text-texto">{formatear(s.valor)}</span>
              <span className="text-texto-2">· {porcentaje(s.valor)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
