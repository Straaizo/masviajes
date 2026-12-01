import { Ban, CircleCheck, CirclePlus, Flag, HandCoins, PencilLine, Play, UserRoundCheck, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatearHora } from '@/lib/formato'
import { fechaCorta } from '@/lib/periodo'

export type TipoEventoViaje = 'creado' | 'asignado' | 'iniciado' | 'terminado' | 'completado' | 'pagado' | 'cancelado' | 'cambio'

export interface EventoViaje {
  tipo: TipoEventoViaje
  /** Instante ISO */
  fecha: string
  detalle?: string
}

export interface LineaTiempoViajeProps {
  eventos: readonly EventoViaje[]
  className?: string
}

const config: Record<TipoEventoViaje, { texto: string; Icono: LucideIcon; color: string }> = {
  creado: { texto: 'Viaje creado', Icono: CirclePlus, color: 'bg-segmento text-etiqueta' },
  asignado: { texto: 'Conductor asignado', Icono: UserRoundCheck, color: 'bg-segmento text-etiqueta' },
  iniciado: { texto: 'Viaje iniciado', Icono: Play, color: 'bg-primario-suave text-primario' },
  terminado: { texto: 'Viaje terminado', Icono: Flag, color: 'bg-primario-suave text-primario' },
  completado: { texto: 'Viaje completado', Icono: CircleCheck, color: 'bg-segmento text-etiqueta' },
  pagado: { texto: 'Pago registrado', Icono: HandCoins, color: 'bg-exito-suave text-exito' },
  cancelado: { texto: 'Viaje cancelado', Icono: Ban, color: 'bg-peligro-suave text-peligro' },
  cambio: { texto: 'Viaje modificado', Icono: PencilLine, color: 'bg-alerta-suave text-alerta' },
}

/** Historial del viaje como <ol> vertical: icono por evento, "27 nov · 10:32" y detalle opcional. */
export function LineaTiempoViaje({ eventos, className }: LineaTiempoViajeProps) {
  return (
    <ol aria-label="Historial del viaje" className={cn('flex flex-col', className)}>
      {eventos.map((e, i) => {
        const { texto, Icono, color } = config[e.tipo]
        const ultimo = i === eventos.length - 1
        return (
          <li key={`${e.tipo}-${e.fecha}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
            {!ultimo && <span aria-hidden="true" className="absolute top-9 bottom-0 left-[17px] w-0.5 bg-borde" />}
            <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-full', color)}>
              <Icono size={18} strokeWidth={2} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col pt-1.5">
              <p className="text-sm font-semibold text-texto">{texto}</p>
              <p className="text-sm text-texto-2">
                <time dateTime={e.fecha} className="cifras">
                  {fechaCorta(e.fecha)} · {formatearHora(e.fecha)}
                </time>
                {e.detalle && <span> · {e.detalle}</span>}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
