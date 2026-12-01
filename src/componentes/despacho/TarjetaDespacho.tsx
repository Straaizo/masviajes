import { Ban, Copy, Eye, Pencil, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { ChipPatente, Insignia, MenuAcciones, type AccionMenu } from '@/componentes/ui'
import { formatearDuracion, InsigniaViaje, minutosDeViaje, RutaViaje } from '@/componentes/viaje'
import type { ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { formatearHora, formatearKm } from '@/lib/formato'
import { empresaCorta } from '@/lib/texto'
import { alertasDespacho } from './despacho'

export type AccionDespacho = 'ver' | 'editar' | 'duplicar' | 'cancelar'

export interface TarjetaDespachoProps {
  viaje: ViajeDetallado
  ahora: Date
  /** '/despacho' o '/admin/despacho' */
  base: string
  alAccion: (accion: AccionDespacho, viaje: ViajeDetallado) => void
  /** Muestra la insignia de estado (pestañas móviles y listas mezcladas) */
  conEstado?: boolean
  /** Destello al cambiar de columna */
  destacada?: boolean
}

/** Tarjeta de un viaje en el tablero de despacho (spec UX §4.4). Nunca muestra montos ni estado de pago. */
export function TarjetaDespacho({ viaje, ahora, base, alAccion, conEstado, destacada }: TarjetaDespachoProps) {
  const alertas = alertasDespacho(viaje, ahora)
  const editable = viaje.estado === 'programado' || viaje.estado === 'en_curso'
  const enCurso = viaje.estado === 'en_curso'
  const completado = viaje.estado === 'completado'
  const minutos = minutosDeViaje(viaje)
  const hora =
    enCurso && viaje.inicio_at
      ? formatearHora(viaje.inicio_at)
      : (viaje.hora_programada ?? (viaje.inicio_at ? formatearHora(viaje.inicio_at) : '—'))

  const acciones: AccionMenu[] = [
    { texto: 'Ver detalle', icono: Eye, alPresionar: () => alAccion('ver', viaje) },
    ...(editable ? [{ texto: 'Editar', icono: Pencil, alPresionar: () => alAccion('editar', viaje) }] : []),
    { texto: 'Duplicar', icono: Copy, alPresionar: () => alAccion('duplicar', viaje) },
    ...(editable
      ? [{ texto: 'Cancelar viaje', icono: Ban, peligro: true, alPresionar: () => alAccion('cancelar', viaje) }]
      : []),
  ]

  return (
    <article
      aria-labelledby={`viaje-${viaje.id}`}
      className={cn(
        'relative flex flex-col gap-1 rounded-input border border-borde bg-superficie py-2 pr-2 pl-3 transition-[colors,box-shadow] duration-300 hover:shadow-tarjeta',
        alertas.length > 0 && 'border-l-4 border-l-alerta',
        destacada && 'motion-safe:bg-primario-suave',
      )}
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 pt-2.5">
          <span className="cifras text-lg leading-6 font-bold text-primario">{hora}</span>
          {enCurso && viaje.inicio_at && (
            <span className="text-sm font-semibold text-primario">
              En ruta hace <span className="cifras">{Math.max(1, Math.floor((ahora.getTime() - new Date(viaje.inicio_at).getTime()) / 60000))}</span> min
            </span>
          )}
          {conEstado && <InsigniaViaje estado={viaje.estado} />}
          {alertas.map((a) => (
            <Insignia key={a} tono="alerta" icono={<TriangleAlert aria-hidden="true" size={16} strokeWidth={2} />}>
              {a}
            </Insignia>
          ))}
          {viaje.origen_registro === 'conductor' && <Insignia tono="neutro">Sin despacho</Insignia>}
        </div>
        <MenuAcciones etiqueta={`Acciones del viaje ${viaje.codigo}`} acciones={acciones} texto="Opciones" className="relative z-10" />
      </div>

      <h3 id={`viaje-${viaje.id}`} className="pr-1 text-base leading-snug font-semibold">
        {/* Toda la tarjeta abre el detalle (el enlace se estira sobre ella; el menú queda encima) */}
        <Link to={`${base}/viaje/${viaje.id}`} className="rounded-sm after:absolute after:inset-0 after:rounded-input hover:text-primario">
          {viaje.nombre_pasajero || 'Pasajero sin nombre'}
        </Link>
        <span className="font-normal text-texto-2"> · {viaje.pasajeros} {viaje.pasajeros === 1 ? 'pasajero' : 'pasajeros'}</span>
      </h3>
      <RutaViaje origen={viaje.origen} destino={viaje.destino} compacta />

      {completado && (
        <p className="cifras text-sm text-texto-2">
          {viaje.inicio_at && viaje.fin_at ? `${formatearHora(viaje.inicio_at)}–${formatearHora(viaje.fin_at)}` : ''}
          {minutos !== null && ` · ${formatearDuracion(minutos)}`}
          {viaje.km !== null && ` · ${formatearKm(viaje.km)}`}
        </p>
      )}

      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 pr-1 text-sm">
        {viaje.vehiculo && <ChipPatente patente={viaje.vehiculo.patente} compacto />}
        <span className="min-w-0 truncate text-texto">{viaje.conductor?.nombre ?? 'Sin conductor'}</span>
        <span className="basis-full truncate text-texto-2">{empresaCorta(viaje.empresa?.nombre)}</span>
      </div>
    </article>
  )
}
