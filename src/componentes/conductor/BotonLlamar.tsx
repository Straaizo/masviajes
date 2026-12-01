import { Phone } from 'lucide-react'
import { clasesBoton, type TamanoBoton, type VarianteBoton } from '@/componentes/ui'
import { cn } from '@/lib/cn'

export interface BotonLlamarProps {
  nombre: string
  telefono: string
  /** Texto visible (default "Llamar") */
  texto?: string
  /** Desde lg agrega el número junto al texto ("Llamar · +56 9 1234 5601") */
  numeroEnEscritorio?: boolean
  variante?: VarianteBoton
  tamano?: TamanoBoton
  /** Solo icono (botón 44×44) */
  soloIcono?: boolean
  anchoCompleto?: boolean
  className?: string
}

/** Enlace tel: con apariencia de botón; aria-label "Llamar a {nombre}, {teléfono}". */
export function BotonLlamar({
  nombre,
  telefono,
  texto = 'Llamar',
  numeroEnEscritorio = false,
  variante = 'secundario',
  tamano = 'grande',
  soloIcono = false,
  anchoCompleto,
  className,
}: BotonLlamarProps) {
  return (
    <a
      href={`tel:${telefono.replace(/[^\d+]/g, '')}`}
      aria-label={`Llamar a ${nombre}, ${telefono}`}
      className={cn(clasesBoton({ variante, tamano, soloIcono, anchoCompleto }), className)}
    >
      <Phone aria-hidden="true" size={20} strokeWidth={2} className="shrink-0" />
      {!soloIcono && (
        <span className="truncate">
          {texto}
          {numeroEnEscritorio && <span className="cifras hidden xl:inline"> · {telefono}</span>}
        </span>
      )}
    </a>
  )
}
