import { Tarjeta } from '@/componentes/ui'
import { cn } from '@/lib/cn'
import { formatearCLP, formatearKm } from '@/lib/formato'

export interface ResumenDiaProps {
  viajes: number
  km: number
  cobrado: number
  comision: number
  porCobrar: number
  className?: string
}

/** "Tu día" (tinta): servicios de hoy (Pago Móvil, pagados o no), mi comisión y línea de viajes · km · por cobrar (spec A1). */
export function ResumenDia({ viajes, km, cobrado, comision, porCobrar, className }: ResumenDiaProps) {
  return (
    <Tarjeta variante="tinta" className={cn('flex flex-col gap-4 p-5', className)}>
      <dl className="grid grid-cols-2 gap-4">
        <div className="min-w-0">
          <dt className="text-sm text-sobre-oscuro">Servicios hoy</dt>
          <dd className="cifras truncate text-2xl font-bold">{formatearCLP(cobrado)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-sobre-oscuro">Lo que ganas</dt>
          <dd className="cifras truncate text-2xl font-bold">{formatearCLP(comision)}</dd>
        </div>
      </dl>
      <p className="border-t border-tinta-2 pt-3 text-sm text-sobre-oscuro">
        {viajes === 0 ? (
          'Aún no completas viajes hoy'
        ) : (
          <>
            <span className="cifras">{viajes}</span> {viajes === 1 ? 'viaje' : 'viajes'} ·{' '}
            <span className="cifras">{formatearKm(km)}</span>
            {' · '}
            {porCobrar > 0 ? (
              <span className="text-logo-mas">
                <span className="cifras font-semibold">{formatearCLP(porCobrar)}</span> por cobrar
              </span>
            ) : (
              <span className="text-exito-oscuro">Todo cobrado</span>
            )}
          </>
        )}
      </p>
    </Tarjeta>
  )
}
