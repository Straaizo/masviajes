import { useId, useLayoutEffect, useRef, useState, type ChangeEvent, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { clasesCaja, clasesEtiqueta } from './estilos'
import { MensajeCampo, TextoEtiqueta } from './MensajeCampo'

export type AreaTextoProps = ComponentProps<'textarea'> & {
  etiqueta: string
  error?: string
  ayuda?: string
  /** Muestra contador "38/500" */
  maximo?: number
  /** Agrega " (opcional)" a la etiqueta */
  opcional?: boolean
}

const ALTO_MAXIMO = 240

function ajustarAlto(el: HTMLTextAreaElement | null) {
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, ALTO_MAXIMO)}px`
}

/** Textarea con autoajuste (96–240 px) y contador opcional. */
export function AreaTexto({
  etiqueta,
  error,
  ayuda,
  maximo,
  opcional,
  id,
  className,
  ref,
  onChange,
  value,
  defaultValue,
  'aria-describedby': describedByExterno,
  ...resto
}: AreaTextoProps) {
  const idGenerado = useId()
  const idCampo = id ?? idGenerado
  const idDescripcion = `${idCampo}-desc`
  const idContador = `${idCampo}-contador`
  const interno = useRef<HTMLTextAreaElement | null>(null)
  const [largoInterno, setLargoInterno] = useState(() => String(defaultValue ?? '').length)
  const largo = value !== undefined ? String(value).length : largoInterno
  const excedido = maximo !== undefined && largo > maximo
  const cercaDelMaximo = maximo !== undefined && largo >= maximo * 0.9

  useLayoutEffect(() => {
    ajustarAlto(interno.current)
  }, [value])

  function asignarRef(el: HTMLTextAreaElement | null) {
    interno.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) ref.current = el
  }

  function alEscribir(e: ChangeEvent<HTMLTextAreaElement>) {
    setLargoInterno(e.target.value.length)
    ajustarAlto(e.target)
    onChange?.(e)
  }

  const describedBy = [error || ayuda ? idDescripcion : null, maximo !== undefined ? idContador : null, describedByExterno]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={idCampo} className={clasesEtiqueta}>
        <TextoEtiqueta etiqueta={etiqueta} opcional={opcional} />
      </label>
      <textarea
        id={idCampo}
        ref={asignarRef}
        value={value}
        defaultValue={defaultValue}
        onChange={alEscribir}
        aria-invalid={error || excedido ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn('min-h-24 resize-none px-4 py-3', clasesCaja(!!error || excedido))}
        style={{ maxHeight: ALTO_MAXIMO }}
        {...resto}
      />
      <div className="flex items-start justify-between gap-3">
        <MensajeCampo id={idDescripcion} error={error} ayuda={ayuda} />
        {maximo !== undefined && (
          <>
            <span
              id={idContador}
              aria-hidden="true"
              className={cn('cifras ml-auto shrink-0 text-sm', excedido ? 'font-semibold text-peligro' : 'text-texto-2')}
            >
              {largo}/{maximo}
            </span>
            <span className="sr-only" aria-live="polite">
              {cercaDelMaximo ? `${largo} de ${maximo} caracteres` : ''}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
