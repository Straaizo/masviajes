import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { clasesCaja, clasesEtiqueta } from './estilos'
import { MensajeCampo, TextoEtiqueta } from './MensajeCampo'

export type CampoTextoProps = ComponentProps<'input'> & {
  etiqueta: string
  error?: string
  ayuda?: string
  /** Agrega " (opcional)" a la etiqueta */
  opcional?: boolean
  /** Contenido a la derecha del input (unidad, botón de foto, etc.) */
  adorno?: ReactNode
  /** Contenido fijo a la izquierda (p. ej. "$" o un icono; si no es texto se reserva más espacio) */
  prefijo?: ReactNode
  /** Etiqueta solo para lectores de pantalla (buscadores con lupa y placeholder) */
  ocultarEtiqueta?: boolean
}

export function CampoTexto({
  etiqueta,
  error,
  ayuda,
  opcional,
  adorno,
  prefijo,
  ocultarEtiqueta,
  id,
  className,
  'aria-describedby': describedByExterno,
  ...resto
}: CampoTextoProps) {
  const idGenerado = useId()
  const idCampo = id ?? idGenerado
  const idDescripcion = `${idCampo}-desc`
  const prefijoEsTexto = typeof prefijo === 'string' || typeof prefijo === 'number'
  const describedBy = [error || ayuda ? idDescripcion : null, describedByExterno].filter(Boolean).join(' ')

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={idCampo} className={ocultarEtiqueta ? 'sr-only' : clasesEtiqueta}>
        <TextoEtiqueta etiqueta={etiqueta} opcional={opcional} />
      </label>
      <div className="relative flex items-center">
        {prefijo && (
          <span aria-hidden="true" className="pointer-events-none absolute left-4 flex items-center text-base text-texto-2">
            {prefijo}
          </span>
        )}
        <input
          id={idCampo}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn('h-input px-4', clasesCaja(!!error), prefijo && (prefijoEsTexto ? 'pl-8' : 'pl-11'), adorno && 'pr-14')}
          {...resto}
        />
        {adorno && <div className="absolute right-1 flex items-center">{adorno}</div>}
      </div>
      <MensajeCampo id={idDescripcion} error={error} ayuda={ayuda} />
    </div>
  )
}
