import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { EstadoViaje } from '@/tipos/modelo'

export type TonoInsignia = 'primario' | 'tag' | 'combustible' | 'exito' | 'neutro' | 'alerta' | 'peligro'

const tonos: Record<TonoInsignia, string> = {
  primario: 'bg-primario-suave text-primario',
  tag: 'bg-tag-suave text-tag',
  combustible: 'bg-combustible-suave text-combustible',
  exito: 'bg-exito-suave text-exito',
  neutro: 'bg-segmento text-etiqueta',
  alerta: 'bg-alerta-suave text-alerta',
  peligro: 'bg-peligro-suave text-peligro',
}

export interface InsigniaProps {
  tono?: TonoInsignia
  icono?: ReactNode
  children: ReactNode
  className?: string
}

export function Insignia({ tono = 'neutro', icono, children, className }: InsigniaProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        tonos[tono],
        className,
      )}
    >
      {icono}
      {children}
    </span>
  )
}

const estados: Record<EstadoViaje, { tono: TonoInsignia; texto: string; icono?: ReactNode }> = {
  programado: { tono: 'neutro', texto: 'Programado' },
  en_curso: { tono: 'primario', texto: 'En curso' },
  completado: { tono: 'exito', texto: 'Completado' },
  cancelado: { tono: 'peligro', texto: 'Cancelado' },
}

export function InsigniaEstado({ estado }: { estado: EstadoViaje }) {
  const { tono, texto, icono } = estados[estado]
  return (
    <Insignia tono={tono} icono={icono}>
      {texto}
    </Insignia>
  )
}
