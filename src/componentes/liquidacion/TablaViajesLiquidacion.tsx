import { useMemo } from 'react'
import type { ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import { extraerComuna } from '@/lib/tarifas'
import { filaPlanilla, totalesPlanilla } from './planilla'

export interface TablaViajesLiquidacionProps {
  viajes: readonly ViajeDetallado[]
  tituloAccesible: string
  className?: string
}

const fechaCortaTabla = (iso: string) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}`
const comuna = (direccion: string) => extraerComuna(direccion) || direccion

const th = 'h-10 whitespace-nowrap border-b border-borde bg-primario-suave px-3 text-xs font-semibold text-etiqueta'
const td = 'border-b border-borde px-3 py-2'

/**
 * Viajes del mes en pantalla (UX 7): Fecha, Viaje (ruta + empresa), Pago Móvil, Valor y Medio, con totales siempre visibles.
 * Las 16 columnas de la planilla quedan para el Excel.
 */
export function TablaViajesLiquidacion({ viajes, tituloAccesible, className }: TablaViajesLiquidacionProps) {
  const filas = useMemo(() => viajes.map((v) => ({ v, f: filaPlanilla(v) })), [viajes])
  const suma = totalesPlanilla(filas.map((x) => x.f))

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={tituloAccesible}
      className={cn('max-h-[70dvh] overflow-auto rounded-tarjeta bg-superficie shadow-tarjeta', className)}
    >
      <table className="w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{tituloAccesible}</caption>
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col" className={cn(th, 'pl-4 text-left')}>
              Fecha
            </th>
            <th scope="col" className={cn(th, 'w-full text-left')}>
              Viaje
            </th>
            <th scope="col" className={cn(th, 'text-right')}>
              Total del viaje
            </th>
            <th scope="col" className={cn(th, 'text-right')}>
              Pago conductor
            </th>
            <th scope="col" className={cn(th, 'pr-4 text-left')}>
              Medio
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map(({ v, f }) => {
            const ruta = `${comuna(f.origen)} → ${comuna(f.destino)}`
            const empresa = v.empresa?.tipo === 'particular' ? 'Particular' : f.empresa
            return (
              <tr key={f.id} className="hover:bg-fondo">
                <td className={cn(td, 'cifras pl-4 whitespace-nowrap')}>{fechaCortaTabla(f.fecha)}</td>
                <td className={cn(td, 'max-w-0')}>
                  <span className="block truncate font-medium" title={ruta}>
                    {ruta}
                  </span>
                  <span className="block truncate text-xs text-texto-2" title={empresa}>
                    {empresa || '—'}
                  </span>
                </td>
                <td className={cn(td, 'cifras text-right font-semibold whitespace-nowrap')}>{formatearCLP(f.pagoMovil)}</td>
                <td className={cn(td, 'cifras text-right whitespace-nowrap')}>{formatearCLP(f.valor)}</td>
                <td className={cn(td, 'pr-4 whitespace-nowrap text-texto-2')}>{f.medioPago}</td>
              </tr>
            )
          })}
        </tbody>
        {filas.length > 0 && (
          <tfoot className="sticky bottom-0 z-10">
            <tr className="font-semibold">
              <td colSpan={2} className="h-11 border-t-2 border-borde-input bg-segmento px-3 pl-4">
                Totales · {filas.length} {filas.length === 1 ? 'viaje' : 'viajes'}
              </td>
              <td className="cifras h-11 border-t-2 border-borde-input bg-segmento px-3 text-right whitespace-nowrap">{formatearCLP(suma.pagoMovil)}</td>
              <td className="cifras h-11 border-t-2 border-borde-input bg-segmento px-3 text-right whitespace-nowrap">{formatearCLP(suma.valor)}</td>
              <td className="h-11 border-t-2 border-borde-input bg-segmento px-3 pr-4" />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
