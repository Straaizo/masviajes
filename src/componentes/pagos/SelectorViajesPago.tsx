import { Casilla } from '@/componentes/ui'
import { InsigniaPago } from '@/componentes/viaje'
import type { ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso } from '@/lib/periodo'
import { extraerComuna } from '@/lib/tarifas'

export interface SelectorViajesPagoProps {
  viajes: readonly ViajeDetallado[]
  seleccion: ReadonlySet<string>
  alCambiar: (seleccion: Set<string>) => void
  /** Viaje que el pago no alcanza a cubrir completo (asignación automática) */
  parcial?: { id: string; faltante: number } | null
  /** Nombre accesible del grupo */
  etiqueta?: string
  className?: string
}

const nombreEmpresa = (v: ViajeDetallado) => (v.empresa?.tipo === 'particular' ? 'Particular' : (v.empresa?.nombre ?? ''))

/** Lista de viajes pendientes con casilla de 44 px por fila para elegir qué viajes cubre un pago. */
export function SelectorViajesPago({ viajes, seleccion, alCambiar, parcial, etiqueta = 'Viajes que paga', className }: SelectorViajesPagoProps) {
  const todos = viajes.length > 0 && viajes.every((v) => seleccion.has(v.id))
  const algunos = viajes.some((v) => seleccion.has(v.id))

  function alternar(id: string, marcada: boolean) {
    const sig = new Set(seleccion)
    if (marcada) sig.add(id)
    else sig.delete(id)
    alCambiar(sig)
  }

  return (
    <div role="group" aria-label={etiqueta} className={cn('overflow-hidden rounded-tarjeta bg-superficie shadow-tarjeta', className)}>
      {viajes.length > 1 && (
        <div className="border-b border-borde bg-fondo px-4">
          <Casilla
            etiqueta={<span className="text-sm font-semibold">Marcar todos los viajes que cubre el pago ({viajes.length})</span>}
            marcada={todos}
            indeterminada={!todos && algunos}
            alCambiar={(m) => alCambiar(m ? new Set(viajes.map((v) => v.id)) : new Set())}
          />
        </div>
      )}
      <ul className="divide-y divide-borde">
        {viajes.map((v) => {
          const marcada = seleccion.has(v.id)
          return (
            <li key={v.id} className={cn('px-4 transition-colors', marcada && 'bg-primario-suave')}>
              <Casilla
                marcada={marcada}
                alCambiar={(m) => alternar(v.id, m)}
                className="items-start py-1 [&>span:first-of-type]:mt-3"
                etiqueta={
                  <span className="flex min-w-0 items-start justify-between gap-3">
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="line-clamp-2 font-semibold">
                        {fechaCorta(fechaDesdeIso(v.fecha))} · {extraerComuna(v.origen) || v.origen} → {extraerComuna(v.destino) || v.destino}
                      </span>
                      <span className="truncate text-sm text-texto-2">
                        {v.codigo} · {nombreEmpresa(v)}
                      </span>
                      {parcial?.id === v.id && (
                        <span className="mt-1">
                          <InsigniaPago estado="parcial" faltante={parcial.faltante} />
                        </span>
                      )}
                    </span>
                    <span className="cifras shrink-0 pt-0.5 text-base font-semibold">{formatearCLP(v.pago_movil ?? 0)}</span>
                  </span>
                }
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}
