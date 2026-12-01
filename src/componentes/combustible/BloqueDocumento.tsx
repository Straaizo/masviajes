import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { EstadoDoc } from './estado'
import { InsigniaDocumento } from './EstadoDocumentos'

export interface BloqueDocumentoProps {
  numero: 1 | 2
  tipo: 'comprobante' | 'boleta'
  estado: EstadoDoc
  /** Campos del documento (CampoFoto arriba, datos debajo) */
  children: ReactNode
  /** Deshabilita los campos (documento ya guardado) */
  soloLectura?: boolean
  className?: string
}

const TITULO = { comprobante: 'Comprobante de pago (voucher o transferencia)', boleta: 'Boleta' } as const

/**
 * Bloque de un documento de combustible (spec UX §4.2): <fieldset> con legend (número, título e insignia de
 * estado), borde sólido (izquierdo naranjo si está completo); el discontinuo queda solo en la zona de la foto.
 */
export function BloqueDocumento({ numero, tipo, estado, children, soloLectura, className }: BloqueDocumentoProps) {
  const completo = estado === 'completo'
  return (
    <fieldset
      disabled={soloLectura}
      className={cn(
        'min-w-0 rounded-tarjeta border bg-superficie p-4 sm:p-5',
        completo ? 'border-borde border-l-4 border-l-combustible' : 'border-borde',
        className,
      )}
    >
      <legend className="sr-only">
        {TITULO[tipo]}: {completo ? 'Completo' : 'Falta'}
      </legend>
      {/* < sm la insignia baja bajo el título para que este quepa en una línea */}
      <div aria-hidden="true" className="mb-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 sm:flex">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-combustible-suave text-xs font-bold text-combustible">
          {numero}
        </span>
        <h3 className="min-w-0 text-base font-semibold sm:flex-1">{TITULO[tipo]}</h3>
        <InsigniaDocumento tipo={tipo} estado={estado} className="col-start-2 justify-self-start" />
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </fieldset>
  )
}
