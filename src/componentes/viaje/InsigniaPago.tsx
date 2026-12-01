import { CircleCheck, CircleDashed, Clock } from 'lucide-react'
import { Insignia } from '@/componentes/ui'
import { cn } from '@/lib/cn'
import type { MedioPago, Viaje } from '@/tipos/modelo'
import { textoInsigniaPago } from './calculo'

export type EstadoInsigniaPago = 'pendiente' | 'pagado' | 'parcial'

export interface InsigniaPagoProps {
  estado: EstadoInsigniaPago
  /** Agrega " · Efectivo" / " · Transferencia" (pagado: efectivo o transferencia; pendiente: solo transferencia) */
  medio?: MedioPago
  /** Parcial: monto que falta ("Parcial · faltan $7.800") */
  faltante?: number
  /** Días de antigüedad del pendiente (admin, > 30): agrega " · 34 días" */
  dias?: number
  /** Colores para superficies tinta */
  sobreOscuro?: boolean
  className?: string
}

/** Estado de pago: pagado = éxito + CircleCheck; pendiente = alerta + Clock; parcial = alerta + CircleDashed. */
export function InsigniaPago({ estado, medio, faltante, dias, sobreOscuro, className }: InsigniaPagoProps) {
  const Icono = estado === 'pagado' ? CircleCheck : estado === 'parcial' ? CircleDashed : Clock
  return (
    <Insignia
      tono={estado === 'pagado' ? 'exito' : 'alerta'}
      icono={<Icono aria-hidden="true" size={16} strokeWidth={2} />}
      className={cn(sobreOscuro && cn('bg-tinta-2', estado === 'pagado' ? 'text-exito-oscuro' : 'text-logo-mas'), className)}
    >
      {textoInsigniaPago({ estado, medio, faltante, dias })}
    </Insignia>
  )
}

export interface InsigniaPagoViajeProps {
  viaje: Pick<Viaje, 'estado' | 'estado_pago' | 'medio_pago'>
  /** Mostrar el medio de pago junto al estado (default true) */
  conMedio?: boolean
  dias?: number
  sobreOscuro?: boolean
  className?: string
}

/** InsigniaPago de un viaje: solo se muestra si está completado (programado, en curso y cancelado no aplican). */
export function InsigniaPagoViaje({ viaje, conMedio = true, dias, sobreOscuro, className }: InsigniaPagoViajeProps) {
  if (viaje.estado !== 'completado') return null
  return (
    <InsigniaPago
      estado={viaje.estado_pago}
      medio={conMedio ? viaje.medio_pago : undefined}
      dias={viaje.estado_pago === 'pendiente' ? dias : undefined}
      sobreOscuro={sobreOscuro}
      className={className}
    />
  )
}
