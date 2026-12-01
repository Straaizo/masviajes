import { LoaderCircle, Route, TriangleAlert } from 'lucide-react'
import type { EstadoRuta } from '@/hooks/useRutaEstimada'
import { cn } from '@/lib/cn'
import { formatearKm } from '@/lib/formato'
import type { FuenteRuta } from '@/tipos/modelo'
import { formatearDuracion } from './calculo'

const TEXTO_FUENTE: Record<FuenteRuta, string> = {
  google: 'Según Google Maps, con tráfico',
  osm: 'Por calles según OpenStreetMap (sin tráfico)',
  simulada: 'Aproximada por comuna (sin conexión al mapa)',
}

export interface ResumenRutaEstimadaProps {
  ruta: EstadoRuta
  /** Texto bajo el error (qué pasa si no se puede estimar) */
  siFalla?: string
  className?: string
}

/** "Ruta estimada · 18,4 km · 32 min · Según Google Maps" (o calculando / error) bajo origen y destino. */
export function ResumenRutaEstimada({ ruta, siFalla = 'Los km se ingresarán al completar el viaje.', className }: ResumenRutaEstimadaProps) {
  if (ruta.estado === 'vacio') return null
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex items-start gap-3 rounded-input border border-borde bg-fondo px-3 py-2.5 text-sm', className)}
    >
      {ruta.estado === 'calculando' && (
        <>
          <LoaderCircle aria-hidden="true" size={18} strokeWidth={2} className="mt-0.5 shrink-0 animate-spin text-primario" />
          <span className="text-texto-2">Calculando ruta…</span>
        </>
      )}
      {ruta.estado === 'listo' && (
        <>
          <Route aria-hidden="true" size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-primario" />
          <span className="flex flex-col">
            <span>
              Ruta estimada: <span className="cifras font-semibold">{formatearKm(ruta.ruta.km)}</span>
              {' · '}
              <span className="cifras font-semibold text-primario">{formatearDuracion(ruta.ruta.minutos)}</span>
            </span>
            <span className="text-xs text-texto-2">
              {TEXTO_FUENTE[ruta.ruta.fuente]}
            </span>
          </span>
        </>
      )}
      {ruta.estado === 'error' && (
        <>
          <TriangleAlert aria-hidden="true" size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-alerta" />
          <span className="flex flex-col">
            <span className="font-medium text-alerta">{ruta.mensaje}</span>
            <span className="text-xs text-texto-2">{siFalla}</span>
          </span>
        </>
      )}
    </div>
  )
}
