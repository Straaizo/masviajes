import { ArrowLeft } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'

export interface EncabezadoPaginaProps {
  /** Siempre es el <h1> de la página; actualiza document.title ("Nuevo viaje · +Viajes") */
  titulo: string
  /** Fecha, código, contador */
  subtitulo?: ReactNode
  /** Ruta o función: muestra el botón "Volver" */
  volverA?: string | (() => void)
  /** Derecha en escritorio; bajo el título en móvil */
  acciones?: ReactNode
  /** 'tinta' para Viaje en curso */
  variante?: 'clara' | 'tinta'
  /** Sticky arriba (pantallas de flujo en móvil) */
  fijo?: boolean
  className?: string
}

export function EncabezadoPagina({
  titulo,
  subtitulo,
  volverA,
  acciones,
  variante = 'clara',
  fijo,
  className,
}: EncabezadoPaginaProps) {
  useEffect(() => {
    document.title = `${titulo} · +Viajes`
  }, [titulo])

  const tinta = variante === 'tinta'
  const clasesVolver = cn(
    'inline-flex h-tactil shrink-0 items-center justify-center gap-1.5 rounded-full border pr-4 pl-3 text-sm font-semibold transition-colors',
    tinta ? 'border-white/25 text-white hover:bg-tinta-2' : 'border-borde bg-superficie text-texto shadow-tarjeta hover:bg-segmento',
  )
  const contenidoVolver = (
    <>
      <ArrowLeft aria-hidden="true" size={20} strokeWidth={2} />
      <span>Volver</span>
    </>
  )

  return (
    <header
      className={cn(
        'flex min-h-14 flex-wrap items-center gap-x-3 gap-y-3',
        tinta && 'sobre-oscuro bg-tinta text-white',
        fijo && 'sticky top-0 z-20 max-lg:py-2',
        fijo && !tinta && 'bg-fondo',
        className,
      )}
    >
      {volverA !== undefined &&
        (typeof volverA === 'string' ? (
          <Link to={volverA} aria-label="Volver" data-volver="" className={clasesVolver}>
            {contenidoVolver}
          </Link>
        ) : (
          <button type="button" aria-label="Volver" data-volver="" onClick={volverA} className={clasesVolver}>
            {contenidoVolver}
          </button>
        ))}
      {volverA !== undefined && <span aria-hidden="true" className="basis-full md:hidden" />}
      <div className="min-w-0 flex-1 md:min-w-[12rem]">
        <h1 className="line-clamp-2 text-[22px] leading-7 font-semibold tracking-tight break-words md:truncate md:text-[26px] md:leading-8 lg:text-[34px] lg:leading-10">
          {titulo}
        </h1>
        {subtitulo && <p className={cn('text-sm', tinta ? 'text-sobre-oscuro' : 'text-texto-2')}>{subtitulo}</p>}
      </div>
      {acciones && <div className="flex w-full flex-wrap items-center gap-2 empty:hidden md:w-auto">{acciones}</div>}
    </header>
  )
}
