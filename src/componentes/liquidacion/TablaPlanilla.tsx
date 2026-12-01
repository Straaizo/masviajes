import { useMemo } from 'react'
import type { ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { formatearCLP, formatearKm } from '@/lib/formato'
import { COLUMNAS_PLANILLA, filaPlanilla, totalesPlanilla, type FilaPlanilla } from './planilla'

export interface TablaPlanillaProps {
  viajes: readonly ViajeDetallado[]
  /** Fila final con totales de Pago Móvil y Valor (default true) */
  totales?: boolean
  tituloAccesible: string
  className?: string
}

const fechaTabla = (iso: string) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`

const celdas: ((f: FilaPlanilla) => string)[] = [
  (f) => f.patente,
  (f) => fechaTabla(f.fecha),
  (f) => f.cliente,
  (f) => f.fono,
  (f) => f.origen,
  (f) => f.destino,
  (f) => f.horaInicio,
  (f) => f.horaTermino,
  (f) => formatearCLP(f.peaje),
  (f) => formatearKm(f.km),
  (f) => formatearCLP(f.pagoMovil),
  (f) => formatearCLP(f.valor),
  (f) => f.empresa,
  (f) => f.medioPago,
  (f) => f.comentario,
  (f) => formatearCLP(f.estacionamiento),
]

const ES_NUMERO = new Set([8, 9, 10, 11, 15])
const ES_HORA = new Set([6, 7])

/** Viajes con las mismas columnas que el Excel (spec §5): encabezado azul claro, 1.ª columna fija, totales. */
export function TablaPlanilla({ viajes, totales = true, tituloAccesible, className }: TablaPlanillaProps) {
  const filas = useMemo(() => viajes.map(filaPlanilla), [viajes])
  const suma = totalesPlanilla(filas)

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={`${tituloAccesible} (desplázate horizontalmente)`}
      className={cn('max-h-[70dvh] overflow-auto rounded-tarjeta bg-superficie shadow-tarjeta', className)}
    >
      <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{tituloAccesible}</caption>
        <thead className="sticky top-0 z-20">
          <tr>
            {COLUMNAS_PLANILLA.map((c, i) => (
              <th
                key={c.titulo}
                scope="col"
                className={cn(
                  'h-10 whitespace-nowrap border-b border-borde bg-primario-suave px-3 text-xs font-semibold text-etiqueta',
                  ES_NUMERO.has(i) ? 'text-right' : 'text-left',
                  i === 0 && 'sticky left-0 z-10 border-r pl-4',
                )}
              >
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.id} className="hover:bg-fondo">
              {celdas.map((celda, i) => (
                <td
                  key={i}
                  className={cn(
                    'h-10 whitespace-nowrap border-b border-borde px-3',
                    ES_NUMERO.has(i) && 'cifras text-right',
                    ES_HORA.has(i) && 'cifras text-primario',
                    i === 1 && 'cifras',
                    (i === 4 || i === 5 || i === 14) && 'max-w-[260px] truncate',
                    i === 0 && 'cifras sticky left-0 z-10 border-r bg-superficie pl-4 font-semibold',
                  )}
                  title={i === 4 || i === 5 || i === 14 ? celda(f) : undefined}
                >
                  {celda(f) || '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {totales && filas.length > 0 && (
          <tfoot className="sticky bottom-0 z-20">
            <tr className="font-semibold">
              {COLUMNAS_PLANILLA.map((c, i) => (
                <td
                  key={c.titulo}
                  className={cn(
                    'h-11 whitespace-nowrap border-t-2 border-borde-input bg-segmento px-3',
                    i === 0 && 'sticky left-0 z-10 pl-4',
                    (i === 10 || i === 11) && 'cifras text-right',
                  )}
                >
                  {i === 0 ? 'Totales' : i === 10 ? formatearCLP(suma.pagoMovil) : i === 11 ? formatearCLP(suma.valor) : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
