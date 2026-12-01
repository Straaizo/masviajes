import { CircleCheck, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import { textoCuadre } from './cuadre'

export interface CuadrePagoProps {
  montoPago: number | null
  montoViajes: number
  /** Texto de la línea de viajes (default "Seleccionado") */
  etiquetaViajes?: string
  className?: string
}

/** Barra tinta compacta que compara el monto del pago con la suma de los viajes elegidos. */
export function CuadrePago({ montoPago, montoViajes, etiquetaViajes = 'Seleccionado', className }: CuadrePagoProps) {
  const estado = montoPago && montoPago > 0 ? textoCuadre(montoPago, montoViajes) : null
  return (
    <div className={cn('sobre-oscuro rounded-tarjeta bg-tinta p-4 text-white', className)}>
      <dl className="flex flex-col gap-1.5 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-sobre-oscuro">{etiquetaViajes}</dt>
          <dd className="cifras text-base font-semibold">{formatearCLP(montoViajes)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-sobre-oscuro">Monto del pago</dt>
          <dd className="cifras text-base font-semibold">{montoPago ? formatearCLP(montoPago) : '—'}</dd>
        </div>
      </dl>
      <p
        aria-live="polite"
        className={cn(
          'mt-3 flex items-center gap-2 border-t border-tinta-2 pt-3 text-sm font-semibold',
          estado?.cuadra ? 'text-exito-oscuro' : estado ? 'text-logo-mas' : 'text-sobre-oscuro',
        )}
      >
        {estado ? (
          <>
            {estado.cuadra ? (
              <CircleCheck aria-hidden="true" size={18} strokeWidth={2} />
            ) : (
              <TriangleAlert aria-hidden="true" size={18} strokeWidth={2} />
            )}
            {estado.texto}
          </>
        ) : (
          'Ingresa el monto para ver si cuadra'
        )}
      </p>
    </div>
  )
}

/** Línea compacta para el `resumen` de BarraAccionFija: "Seleccionado $X de $Y · Cuadra / Faltan $Z". */
export function ResumenCuadre({ montoPago, montoViajes, etiquetaViajes = 'Seleccionado' }: Omit<CuadrePagoProps, 'className'>) {
  const estado = montoPago && montoPago > 0 ? textoCuadre(montoPago, montoViajes) : null
  return (
    <p aria-live="polite" className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
      <span className="text-texto-2">
        {etiquetaViajes} <span className="cifras font-semibold text-texto">{formatearCLP(montoViajes)}</span>
        {montoPago ? (
          <>
            {' '}
            de <span className="cifras font-semibold text-texto">{formatearCLP(montoPago)}</span>
          </>
        ) : null}
      </span>
      {estado && (
        <span className={cn('inline-flex items-center gap-1 font-semibold', estado.cuadra ? 'text-exito' : 'text-alerta')}>
          {estado.cuadra ? <CircleCheck aria-hidden="true" size={16} strokeWidth={2} /> : <TriangleAlert aria-hidden="true" size={16} strokeWidth={2} />}
          {estado.texto}
        </span>
      )}
    </p>
  )
}
