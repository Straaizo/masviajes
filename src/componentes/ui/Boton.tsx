import { LoaderCircle } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { clasesBoton, type TamanoBoton, type VarianteBoton } from './estilos'

type PropsBase = Omit<ComponentProps<'button'>, 'aria-label'> & {
  variante?: VarianteBoton
  tamano?: TamanoBoton
  icono?: ReactNode
  anchoCompleto?: boolean
  /** Muestra spinner, deshabilita (evita doble envío) y pone aria-busy */
  cargando?: boolean
  /** Texto mientras carga, p. ej. "Guardando…" */
  textoCargando?: string
}

/** Si no hay texto visible (soloIcono) el aria-label es obligatorio. */
export type BotonProps =
  | (PropsBase & { soloIcono?: false; 'aria-label'?: string })
  | (PropsBase & { soloIcono: true; 'aria-label': string })

export function Boton({
  variante = 'primario',
  tamano = 'grande',
  icono,
  anchoCompleto,
  soloIcono,
  cargando = false,
  textoCargando,
  className,
  children,
  disabled,
  type = 'button',
  ...resto
}: BotonProps) {
  return (
    <button
      type={type}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={cn(clasesBoton({ variante, tamano, soloIcono, anchoCompleto }), className)}
      {...resto}
    >
      {cargando ? (
        <LoaderCircle aria-hidden="true" size={20} strokeWidth={2} className="motion-safe:animate-spin" />
      ) : (
        icono
      )}
      {!soloIcono && (cargando && textoCargando ? textoCargando : children)}
    </button>
  )
}
