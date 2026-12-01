import { CircleAlert, CircleCheck, Fuel, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type TonoAviso = 'combustible' | 'alerta' | 'peligro' | 'exito' | 'info'

export interface AvisoProps {
  tono?: TonoAviso
  titulo?: string
  children?: ReactNode
  /** Botón opcional a la derecha/abajo */
  accion?: ReactNode
  className?: string
}

const tonos: Record<TonoAviso, { clases: string; texto: string; Icono: LucideIcon }> = {
  combustible: { clases: 'bg-combustible-suave border-combustible', texto: 'text-combustible', Icono: Fuel },
  alerta: { clases: 'bg-alerta-suave border-alerta', texto: 'text-alerta', Icono: TriangleAlert },
  peligro: { clases: 'bg-peligro-suave border-peligro', texto: 'text-peligro', Icono: CircleAlert },
  exito: { clases: 'bg-exito-suave border-exito', texto: 'text-exito', Icono: CircleCheck },
  info: { clases: 'bg-primario-suave border-primario', texto: 'text-primario', Icono: Info },
}

/** Alerta en línea. role="alert" solo en tono peligro; el resto role="status". */
export function Aviso({ tono = 'info', titulo, children, accion, className }: AvisoProps) {
  const { clases, texto, Icono } = tonos[tono]
  return (
    <div
      role={tono === 'peligro' ? 'alert' : 'status'}
      className={cn('flex flex-wrap items-start gap-3 rounded-tarjeta border-l-4 p-4', clases, className)}
    >
      <Icono aria-hidden="true" size={20} strokeWidth={2} className={cn('mt-0.5 shrink-0', texto)} />
      <div className="min-w-0 flex-1 text-sm text-texto">
        {titulo && <p className={cn('font-semibold', texto)}>{titulo}</p>}
        {children && <div className={cn(titulo && 'mt-0.5')}>{children}</div>}
      </div>
      {accion && <div className="w-full pl-8 sm:w-auto sm:pl-0">{accion}</div>}
    </div>
  )
}
