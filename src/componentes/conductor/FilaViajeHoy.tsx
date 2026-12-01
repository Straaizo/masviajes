import { Ban, Check, Clock, Play } from 'lucide-react'
import { FilaLista, IconoFila } from '@/componentes/ui'
import { InsigniaPagoViaje, InsigniaViaje } from '@/componentes/viaje'
import type { ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import { extraerComuna } from '@/lib/tarifas'
import { horaDeViaje, nombreEmpresaCorto } from './utilidades'

/** Fila de "Viajes de hoy": hora + ruta por comuna, pasajero o monto y estado. */
export function FilaViajeHoy({ viaje }: { viaje: ViajeDetallado }) {
  const ruta = `${extraerComuna(viaje.origen) || viaje.origen} → ${extraerComuna(viaje.destino) || viaje.destino}`
  const completado = viaje.estado === 'completado'
  const cancelado = viaje.estado === 'cancelado'
  const icono =
    viaje.estado === 'programado' ? (
      <IconoFila icono={Clock} concepto="tiempo" />
    ) : viaje.estado === 'en_curso' ? (
      <IconoFila icono={Play} concepto="tiempo" />
    ) : cancelado ? (
      <IconoFila icono={Ban} />
    ) : (
      <IconoFila icono={Check} concepto="exito" />
    )
  const destino =
    viaje.estado === 'en_curso'
      ? `/app/viajes/${viaje.id}/${viaje.fin_at ? 'completar' : 'en-curso'}`
      : `/app/viajes/${viaje.id}`

  return (
    <FilaLista
      a={destino}
      icono={icono}
      titulo={
        <span className={cn(cancelado && 'text-texto-2 line-through')}>
          <span className="cifras">{horaDeViaje(viaje)}</span> {ruta}
        </span>
      }
      subtitulo={
        completado ? (
          <span>
            <span className="cifras font-semibold text-texto">{formatearCLP(viaje.pago_movil ?? 0)}</span> · {viaje.nombre_pasajero}
          </span>
        ) : (
          `${viaje.nombre_pasajero} · ${nombreEmpresaCorto(viaje.empresa)}`
        )
      }
      etiquetas={completado ? <InsigniaPagoViaje viaje={viaje} /> : <InsigniaViaje estado={viaje.estado} />}
    />
  )
}
