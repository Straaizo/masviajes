import { useState } from 'react'
import { InsigniaPagoViaje } from '@/componentes/viaje'
import type { ViajeDetallado } from '@/datos/consultas'
import { formatearCLP } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso } from '@/lib/periodo'
import { extraerComuna, horaDeInstante } from '@/lib/tarifas'

const DIAS_INICIALES = 3

/** Viajes del mes agrupados por día (móvil), con "Ver los N viajes". */
export function ListaViajesMes({ viajes }: { viajes: readonly ViajeDetallado[] }) {
  const [todos, setTodos] = useState(false)
  const dias = new Map<string, ViajeDetallado[]>()
  for (const v of viajes) dias.set(v.fecha, [...(dias.get(v.fecha) ?? []), v])
  const grupos = [...dias.entries()]
  const visibles = todos ? grupos : grupos.slice(0, DIAS_INICIALES)

  return (
    <div className="flex flex-col gap-4">
      {visibles.map(([fecha, lista]) => (
        <section key={fecha} className="flex flex-col gap-2">
          <h3 className="flex items-baseline justify-between px-1 text-sm font-semibold text-etiqueta">
            <span>{fechaCorta(fechaDesdeIso(fecha))}</span>
            <span className="cifras">{formatearCLP(lista.reduce((s, v) => s + (v.pago_movil ?? 0), 0))}</span>
          </h3>
          <ul className="divide-y divide-borde rounded-tarjeta bg-superficie shadow-tarjeta">
            {lista.map((v) => (
              <li key={v.id} className="flex items-start gap-3 p-4">
                <span className="cifras w-12 shrink-0 pt-0.5 text-sm font-semibold text-primario">
                  {v.inicio_at ? horaDeInstante(v.inicio_at) : (v.hora_programada ?? '')}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="line-clamp-2 font-semibold">
                    {extraerComuna(v.origen) || v.origen} → {extraerComuna(v.destino) || v.destino}
                  </span>
                  <span className="line-clamp-2 text-sm text-texto-2">
                    {v.nombre_pasajero} · {v.empresa?.tipo === 'particular' ? 'Particular' : v.empresa?.nombre}
                  </span>
                  <span className="cifras text-xs text-texto-2">Pago conductor {formatearCLP(v.valor ?? 0)}</span>
                  <InsigniaPagoViaje viaje={v} className="self-start" />
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <span className="cifras font-semibold">{formatearCLP(v.pago_movil ?? 0)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!todos && grupos.length > DIAS_INICIALES && (
        <button
          type="button"
          onClick={() => setTodos(true)}
          className="min-h-tactil rounded-input border border-borde bg-superficie px-4 text-sm font-semibold text-primario hover:bg-fondo"
        >
          Ver los {viajes.length} viajes
        </button>
      )}
    </div>
  )
}
