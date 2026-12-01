import { Building2, Play, StickyNote } from 'lucide-react'
import { useId } from 'react'
import { Boton, Tarjeta } from '@/componentes/ui'
import { InsigniaViaje, RutaViaje } from '@/componentes/viaje'
import type { ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { BotonLlamar } from './BotonLlamar'
import { horaDeViaje, nombreEmpresa, tiempoRelativo } from './utilidades'

export interface TarjetaProximoViajeProps {
  viaje: ViajeDetallado
  ahora: Date
  /** Hay otro viaje en curso: "Iniciar viaje" queda con aria-disabled y ayuda */
  bloqueado?: boolean
  /** Motivo del bloqueo (default "Termina el viaje en curso para iniciar otro.") */
  motivoBloqueo?: string
  iniciando?: boolean
  alIniciar: () => void
  className?: string
}

/** "Próximo viaje": hora, pasajero, ruta, empresa, nota y acciones Llamar / Iniciar viaje (spec A1). */
export function TarjetaProximoViaje({
  viaje,
  ahora,
  bloqueado = false,
  motivoBloqueo = 'Termina el viaje en curso para iniciar otro.',
  iniciando = false,
  alIniciar,
  className,
}: TarjetaProximoViajeProps) {
  const id = useId()
  const relativo = tiempoRelativo(viaje, ahora)
  const pasajeros = `${viaje.pasajeros} ${viaje.pasajeros === 1 ? 'pasajero' : 'pasajeros'}`

  return (
    <section aria-labelledby={`${id}-titulo`} className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={`${id}-titulo`} className="text-lg font-bold">
          Próximo viaje
        </h2>
        {relativo && (
          <p className={cn('text-sm font-semibold', relativo.atrasado ? 'text-alerta' : 'text-primario')}>{relativo.texto}</p>
        )}
      </div>
      <Tarjeta className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="cifras text-[32px] leading-none font-bold text-primario">{horaDeViaje(viaje)}</p>
          <InsigniaViaje estado={viaje.estado} />
        </div>
        <p className="text-base font-semibold">
          {viaje.nombre_pasajero} <span className="font-normal text-texto-2">· {pasajeros}</span>
        </p>
        <RutaViaje origen={viaje.origen} destino={viaje.destino} />
        <p className="flex items-center gap-2 text-sm text-texto-2">
          <Building2 aria-hidden="true" size={16} strokeWidth={2} className="shrink-0" />
          <span className="truncate">{nombreEmpresa(viaje.empresa)}</span>
        </p>
        {viaje.notas_despacho && (
          <p className="flex gap-2 rounded-input bg-fondo px-3 py-2.5 text-sm">
            <StickyNote aria-hidden="true" size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-texto-2" />
            <span>
              <span className="font-semibold">Nota:</span> {viaje.notas_despacho}
            </span>
          </p>
        )}
        <div className={cn('grid gap-3', viaje.telefono_pasajero ? 'grid-cols-[1fr_2fr]' : 'grid-cols-1')}>
          {viaje.telefono_pasajero && (
            <BotonLlamar nombre={viaje.nombre_pasajero} telefono={viaje.telefono_pasajero} numeroEnEscritorio className="px-3" />
          )}
          <Boton
            icono={<Play aria-hidden="true" size={20} strokeWidth={2} />}
            cargando={iniciando}
            textoCargando="Iniciando…"
            aria-disabled={bloqueado || undefined}
            aria-describedby={bloqueado ? `${id}-bloqueo` : undefined}
            onClick={() => {
              if (!bloqueado) alIniciar()
            }}
          >
            Iniciar viaje
          </Boton>
        </div>
        {bloqueado && (
          <p id={`${id}-bloqueo`} className="text-sm text-texto-2">
            {motivoBloqueo}
          </p>
        )}
      </Tarjeta>
    </section>
  )
}
