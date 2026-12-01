import { cn } from '@/lib/cn'

export type VarianteBoton =
  | 'primario'
  | 'secundario'
  | 'combustible'
  | 'tag'
  | 'fantasma'
  | 'peligro'
  | 'peligro-solido'
/** grande = 56 px (acción principal) · normal = 44 px · compacto = 44 px con menos relleno (acciones en tarjetas y filas) */
export type TamanoBoton = 'grande' | 'normal' | 'compacto'

const variantesBoton: Record<VarianteBoton, string> = {
  primario: 'bg-primario text-white hover:bg-primario-hover',
  secundario: 'border border-borde bg-superficie text-texto hover:bg-fondo',
  combustible: 'bg-combustible text-white hover:bg-combustible-hover',
  tag: 'bg-tag text-white hover:bg-tag-hover',
  fantasma: 'border border-primario/30 bg-superficie text-primario hover:border-primario/60 hover:bg-primario-suave',
  peligro: 'border border-borde bg-superficie text-peligro hover:bg-peligro-suave',
  'peligro-solido': 'bg-peligro text-white hover:bg-peligro-hover',
}

/** Clases compartidas por Boton y BotonEnlace. */
export function clasesBoton(opciones: {
  variante?: VarianteBoton
  tamano?: TamanoBoton
  soloIcono?: boolean
  anchoCompleto?: boolean
}): string {
  const { variante = 'primario', tamano = 'grande', soloIcono, anchoCompleto } = opciones
  return cn(
    'inline-flex select-none items-center justify-center gap-2 font-semibold transition-colors',
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
    'aria-disabled:pointer-events-none aria-disabled:opacity-50',
    variantesBoton[variante],
    // El fantasma solo-ícono (ojo de contraseña, cerrar) va sin fondo: dentro de campos el tinte estorba
    soloIcono && variante === 'fantasma' && 'border-0 bg-transparent hover:bg-segmento',
    soloIcono
      ? 'size-tactil shrink-0 rounded-input'
      : tamano === 'grande'
        ? 'h-boton rounded-boton px-6 text-base'
        : tamano === 'compacto'
          ? 'h-tactil gap-1.5 rounded-input px-3 text-sm'
          : 'h-tactil rounded-input px-4 text-sm',
    anchoCompleto && 'w-full',
  )
}

/** Caja de campo (input/textarea/disparador de select): borde, radio y foco sólido (problema 5.5). */
export function clasesCaja(error?: boolean): string {
  return cn(
    'w-full rounded-input border bg-superficie text-base text-texto placeholder:text-texto-2/55',
    'outline-hidden focus:ring-2 focus:ring-primario focus:border-primario',
    'disabled:cursor-not-allowed disabled:opacity-50',
    error ? 'border-2 border-peligro focus:border-peligro focus:ring-peligro' : 'border-borde-input',
  )
}

export const clasesEtiqueta = 'text-sm font-medium text-etiqueta'

/** Enlace o botón de acción secundaria ("Ver como tabla", "Cambiar"): píldora tintada para que se note que se puede tocar. */
export const clasesEnlaceAccion =
  'inline-flex min-h-tactil items-center gap-1.5 self-start rounded-full border border-primario/30 bg-superficie px-4 text-sm font-semibold text-primario transition-colors hover:border-primario/60 hover:bg-primario-suave'
