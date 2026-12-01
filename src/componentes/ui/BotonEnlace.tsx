import type { ReactNode } from 'react'
import { Link, type LinkProps, type To } from 'react-router'
import { cn } from '@/lib/cn'
import { clasesBoton, type TamanoBoton, type VarianteBoton } from './estilos'

type PropsBase = Omit<LinkProps, 'to' | 'className' | 'aria-label'> & {
  /** Destino (equivale a `to` de react-router) */
  a: To
  variante?: VarianteBoton
  tamano?: TamanoBoton
  icono?: ReactNode
  anchoCompleto?: boolean
  className?: string
}

export type BotonEnlaceProps =
  | (PropsBase & { soloIcono?: false; 'aria-label'?: string })
  | (PropsBase & { soloIcono: true; 'aria-label': string })

/** Enlace de react-router con la misma apariencia que Boton. */
export function BotonEnlace({
  a,
  variante = 'primario',
  tamano = 'grande',
  icono,
  anchoCompleto,
  soloIcono,
  className,
  children,
  ...resto
}: BotonEnlaceProps) {
  return (
    <Link to={a} className={cn(clasesBoton({ variante, tamano, soloIcono, anchoCompleto }), className)} {...resto}>
      {icono}
      {!soloIcono && children}
    </Link>
  )
}
