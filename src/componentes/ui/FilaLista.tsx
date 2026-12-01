import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'

export interface FilaListaProps {
  /** Cuadro 40×40 con color de concepto (usar IconoFila o un span propio) */
  icono?: ReactNode
  /** "Santiago → Rancagua" */
  titulo: ReactNode
  /** "VJ-0142 · 14:05" */
  subtitulo?: ReactNode
  /** Derecha: cifra o insignia */
  meta?: ReactNode
  /** Fila de Insignias bajo el subtítulo */
  etiquetas?: ReactNode
  /** Si existe, toda la fila es un <Link> */
  a?: string
  alPresionar?: () => void
  /** Permite título y subtítulo en hasta 2 líneas en vez de truncar (rutas, alertas) */
  multilinea?: boolean
  className?: string
}

/** Contenedor de FilaLista: tarjeta blanca con separadores. FilaLista siempre va dentro de ListaFilas. */
export function ListaFilas({
  children,
  className,
  'aria-label': ariaLabel,
}: {
  children: ReactNode
  className?: string
  'aria-label'?: string
}) {
  return (
    <ul
      aria-label={ariaLabel}
      className={cn('divide-y divide-borde overflow-hidden rounded-tarjeta bg-superficie shadow-tarjeta', className)}
    >
      {children}
    </ul>
  )
}

/** Fila de lista (renderiza un <li>). Interactiva si recibe `a` (enlace) o `alPresionar` (botón). */
export function FilaLista({
  icono,
  titulo,
  subtitulo,
  meta,
  etiquetas,
  a,
  alPresionar,
  multilinea = false,
  className,
}: FilaListaProps) {
  const interactiva = a !== undefined || alPresionar !== undefined
  const recorte = multilinea ? 'line-clamp-2' : 'truncate'
  const contenido = (
    <>
      {icono && <span className="shrink-0">{icono}</span>}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn(recorte, 'font-semibold text-texto')}>{titulo}</span>
        {subtitulo && <span className={cn(recorte, 'text-sm text-texto-2')}>{subtitulo}</span>}
        {etiquetas && <span className="mt-1 flex flex-wrap gap-1.5">{etiquetas}</span>}
      </span>
      {meta && <span className="shrink-0 text-right">{meta}</span>}
      {interactiva && <ChevronRight aria-hidden="true" size={20} strokeWidth={2} className="shrink-0 text-texto-2" />}
    </>
  )
  const clases = cn(
    'flex min-h-16 w-full items-center gap-3 p-4 text-left',
    interactiva && 'cursor-pointer transition-colors hover:bg-fondo focus-visible:outline-offset-[-2px]',
    className,
  )

  return (
    <li className="min-w-0">
      {a !== undefined ? (
        <Link to={a} className={clases} onClick={alPresionar}>
          {contenido}
        </Link>
      ) : alPresionar ? (
        <button type="button" className={clases} onClick={alPresionar}>
          {contenido}
        </button>
      ) : (
        <div className={clases}>{contenido}</div>
      )}
    </li>
  )
}
