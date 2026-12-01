import { Tarjeta } from '@/componentes/ui'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'

export interface ResumenMesProps {
  viajes: number
  pagoMovil: number
  comision: number
  porCobrar: number
  viajesPorCobrar: number
  /** Mes en minúsculas para "Por cobrar en noviembre" (sin él: "Por cobrar") */
  mes?: string
  cargando?: boolean
  className?: string
}

/** Resumen tinta compacto del mes (Mis viajes): viajes, Pago Móvil, mi comisión y por cobrar del mes. */
export function ResumenMes({ viajes, pagoMovil, comision, porCobrar, viajesPorCobrar, mes, cargando, className }: ResumenMesProps) {
  const cifra = (texto: string) =>
    cargando ? <span aria-hidden="true" className="mt-1 block h-6 w-24 rounded bg-tinta-2 motion-safe:animate-pulse" /> : texto
  return (
    <Tarjeta variante="tinta" className={cn('flex flex-col gap-3 p-5 md:flex-row md:items-center md:gap-8', className)}>
      {/* Móvil: Pago Móvil y comisión en 2 columnas con la cifra completa; los viajes van en una línea aparte */}
      <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3 md:gap-8">
        <div className="col-span-2 flex items-baseline gap-2 md:col-span-1 md:block">
          <dt className="text-sm text-sobre-oscuro">Viajes</dt>
          <dd className="cifras text-base font-bold md:text-2xl">{cifra(String(viajes))}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-sobre-oscuro">Total de los viajes</dt>
          <dd className="cifras text-lg font-bold whitespace-nowrap min-[400px]:text-xl md:text-2xl">{cifra(formatearCLP(pagoMovil))}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-sobre-oscuro">Lo que ganas</dt>
          <dd className="cifras text-lg font-bold whitespace-nowrap min-[400px]:text-xl md:text-2xl">{cifra(formatearCLP(comision))}</dd>
        </div>
      </dl>
      {!cargando && (
        <p className="border-t border-tinta-2 pt-3 text-sm md:border-t-0 md:border-l md:pt-0 md:pl-8">
          {porCobrar > 0 ? (
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-logo-mas">
              <span aria-hidden="true" className="size-2 rounded-full bg-logo-mas" />
              {mes ? `Por cobrar en ${mes}` : 'Por cobrar'} <span className="cifras font-semibold">{formatearCLP(porCobrar)}</span>
              <span className="text-sobre-oscuro">
                ({viajesPorCobrar} {viajesPorCobrar === 1 ? 'viaje' : 'viajes'})
              </span>
            </span>
          ) : viajes === 0 ? (
            <span className="text-sobre-oscuro">Sin viajes completados{mes ? ` en ${mes}` : ''}</span>
          ) : (
            <span className="inline-flex items-center gap-2 text-exito-oscuro">
              <span aria-hidden="true" className="size-2 rounded-full bg-exito-oscuro" />
              Todo cobrado{mes ? ` en ${mes}` : ''}
            </span>
          )}
        </p>
      )}
    </Tarjeta>
  )
}
