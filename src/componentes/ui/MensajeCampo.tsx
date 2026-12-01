import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Texto bajo un campo: error (con icono) o ayuda. Sin role="alert" (problema 5.6). */
export function MensajeCampo({ id, error, ayuda }: { id: string; error?: string; ayuda?: string }) {
  const texto = error ?? ayuda
  if (!texto) return null
  return (
    <p id={id} className={cn('flex items-start gap-1.5 text-sm', error ? 'text-peligro' : 'text-texto-2')}>
      {error && <CircleAlert aria-hidden="true" size={16} strokeWidth={2} className="mt-0.5 shrink-0" />}
      {texto}
    </p>
  )
}

/** Etiqueta con sufijo " (opcional)". */
export function TextoEtiqueta({ etiqueta, opcional }: { etiqueta: string; opcional?: boolean }) {
  return (
    <>
      {etiqueta}
      {opcional && <span className="font-normal text-texto-2"> (opcional)</span>}
    </>
  )
}
