import { Ban, CalendarClock, Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { Insignia, type TonoInsignia } from '@/componentes/ui'
import { ETIQUETAS_ESTADO_VIAJE } from '@/lib/etiquetas'
import type { EstadoViaje } from '@/tipos/modelo'

export interface InsigniaViajeProps {
  estado: EstadoViaje
  className?: string
}

const estados: Record<EstadoViaje, { tono: TonoInsignia; icono: ReactNode }> = {
  programado: { tono: 'neutro', icono: <CalendarClock aria-hidden="true" size={16} strokeWidth={2} /> },
  en_curso: {
    tono: 'primario',
    icono: <span aria-hidden="true" className="size-2 rounded-full bg-current motion-safe:animate-pulse" />,
  },
  completado: { tono: 'neutro', icono: <Check aria-hidden="true" size={16} strokeWidth={2} /> },
  cancelado: { tono: 'peligro', icono: <Ban aria-hidden="true" size={16} strokeWidth={2} /> },
}

/** Estado del viaje (nunca en verde: el verde es solo "pagado"). */
export function InsigniaViaje({ estado, className }: InsigniaViajeProps) {
  const { tono, icono } = estados[estado]
  return (
    <Insignia tono={tono} icono={icono} className={className}>
      {ETIQUETAS_ESTADO_VIAJE[estado]}
    </Insignia>
  )
}
