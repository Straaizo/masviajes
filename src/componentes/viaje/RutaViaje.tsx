import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { extraerComuna } from '@/lib/tarifas'

export interface RutaViajeProps {
  origen: string
  destino: string
  /** 'HH:mm' a la izquierda del origen */
  horaInicio?: string
  /** 'HH:mm' a la izquierda del destino */
  horaFin?: string
  /** Una línea por comuna: "Las Condes → Pudahuel" (filas y tarjetas) */
  compacta?: boolean
  className?: string
}

/** Ruta de solo lectura (para editar se usan campos de texto). */
export function RutaViaje({ origen, destino, horaInicio, horaFin, compacta, className }: RutaViajeProps) {
  if (compacta) {
    return (
      <p className={cn('flex min-w-0 items-center gap-1.5 text-sm text-texto', className)}>
        <span className="sr-only">Desde </span>
        <span className="truncate">{extraerComuna(origen) || origen}</span>
        <ArrowRight aria-hidden="true" size={16} strokeWidth={2} className="shrink-0 text-texto-2" />
        <span className="sr-only"> hasta </span>
        <span className="truncate">{extraerComuna(destino) || destino}</span>
      </p>
    )
  }

  const conHoras = horaInicio !== undefined || horaFin !== undefined
  const punto = (relleno: boolean) => (
    <span
      aria-hidden="true"
      className={cn('mt-1.5 size-3 shrink-0 rounded-full border-2 border-primario', relleno ? 'bg-primario' : 'bg-superficie')}
    />
  )

  return (
    <ol aria-label="Ruta" className={cn('flex flex-col', className)}>
      {[
        { tipo: 'Origen', texto: origen, hora: horaInicio, relleno: false },
        { tipo: 'Destino', texto: destino, hora: horaFin, relleno: true },
      ].map((p, i) => (
        <li key={p.tipo} className={cn('relative flex gap-3', i === 0 && 'pb-4')}>
          {conHoras && <span className="cifras w-12 shrink-0 pt-0.5 text-sm font-semibold text-primario">{p.hora ?? ''}</span>}
          <span className="relative flex flex-col items-center">
            {punto(p.relleno)}
            {i === 0 && <span aria-hidden="true" className="absolute top-5 -bottom-4 w-0.5 border-l-2 border-dotted border-borde-input" />}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-xs font-medium text-texto-2">{p.tipo}</span>
            <span className="text-base text-texto">{p.texto}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
