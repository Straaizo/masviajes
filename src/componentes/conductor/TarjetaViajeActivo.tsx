import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import type { ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { extraerComuna } from '@/lib/tarifas'
import { Cronometro } from './Cronometro'

/** Viaje en curso en Hoy: tarjeta azul completa como enlace a la pantalla del viaje (spec A1). */
export function TarjetaViajeActivo({ viaje, className }: { viaje: ViajeDetallado; className?: string }) {
  const terminado = !!viaje.fin_at
  const ruta = `${extraerComuna(viaje.origen) || viaje.origen} → ${extraerComuna(viaje.destino) || viaje.destino}`
  return (
    <section aria-label="Viaje en curso" className={className}>
      <Link
        to={terminado ? `/app/viajes/${viaje.id}/completar` : `/app/viajes/${viaje.id}/en-curso`}
        className="sobre-oscuro flex flex-col gap-3 rounded-tarjeta bg-primario p-5 text-white transition-colors hover:bg-primario-hover"
      >
        <span className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-white motion-safe:animate-pulse" />
            {terminado ? 'Terminado · falta completar' : 'En curso'} · <span className="cifras">{viaje.codigo}</span>
          </span>
          <Cronometro viaje={viaje} className="text-2xl font-bold" />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="truncate text-base font-semibold">{viaje.nombre_pasajero}</span>
          <span className="truncate text-sm text-white/85">{ruta}</span>
        </span>
        <span className={cn('inline-flex min-h-tactil items-center gap-1 self-start text-sm font-semibold underline-offset-4')}>
          {terminado ? 'Completar datos del viaje' : 'Volver al viaje'}
          <ChevronRight aria-hidden="true" size={20} strokeWidth={2} />
        </span>
      </Link>
    </section>
  )
}
