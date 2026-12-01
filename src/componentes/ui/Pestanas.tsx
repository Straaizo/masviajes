import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { useNavegacionRadio } from './useNavegacionRadio'

export interface PestanaItem<T extends string> {
  valor: T
  etiqueta: string
  /** Número en pastilla junto a la etiqueta */
  contador?: number
}

export interface PestanasProps<T extends string> {
  /** Prefijo de ids que enlaza cada pestaña con su PanelPestana (el mismo en ambos) */
  id: string
  /** aria-label del tablist */
  etiqueta: string
  pestanas: readonly PestanaItem<T>[]
  valor: T
  alCambiar: (valor: T) => void
  /** 'linea' (defecto): etiqueta y contador en una línea. 'apilada': contador arriba y etiqueta abajo, sin truncar */
  variante?: 'linea' | 'apilada'
  className?: string
}

export interface PanelPestanaProps<T extends string> {
  /** Mismo `id` que Pestanas */
  id: string
  /** Pestaña a la que pertenece este panel */
  valor: T
  /** Pestaña activa (la `valor` de Pestanas) */
  activo: T
  children: ReactNode
  className?: string
}

const idPestana = (id: string, valor: string) => `${id}-pestana-${valor}`
const idPanel = (id: string, valor: string) => `${id}-panel-${valor}`

/**
 * Pestañas ARIA (tablist/tab) con estilo de ControlSegmentado. Flechas izquierda/derecha, Inicio y Fin
 * mueven el foco y activan la pestaña (activación automática).
 */
export function Pestanas<T extends string>({
  id,
  etiqueta,
  pestanas,
  valor,
  alCambiar,
  variante = 'linea',
  className,
}: PestanasProps<T>) {
  const { indiceTab, alTeclear, registrar } = useNavegacionRadio(
    pestanas.map((p) => p.valor),
    valor,
    alCambiar,
  )
  return (
    <div role="tablist" aria-label={etiqueta} className={cn('flex gap-1 rounded-input bg-segmento p-1', className)}>
      {pestanas.map((p, i) => {
        const activa = p.valor === valor
        return (
          <button
            key={p.valor}
            ref={registrar(i)}
            id={idPestana(id, p.valor)}
            type="button"
            role="tab"
            aria-selected={activa}
            aria-controls={idPanel(id, p.valor)}
            tabIndex={i === indiceTab ? 0 : -1}
            onClick={() => alCambiar(p.valor)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') return
              alTeclear(e, i)
            }}
            className={cn(
              'min-w-0 flex-1 rounded-segmento font-semibold transition-colors',
              variante === 'apilada'
                ? 'flex h-14 flex-col items-center justify-center gap-0.5 px-1'
                : 'inline-flex h-tactil items-center justify-center gap-2 px-3 text-sm',
              activa ? 'bg-superficie text-primario shadow-xs' : 'text-etiqueta hover:text-texto',
            )}
          >
            {variante === 'apilada' ? (
              <>
                {p.contador !== undefined && <span className="cifras text-lg leading-6">{p.contador}</span>}
                <span className="text-xs leading-4">{p.etiqueta}</span>
              </>
            ) : (
              <>
                <span className="truncate">{p.etiqueta}</span>
                {p.contador !== undefined && (
                  <span
                    className={cn(
                      'cifras min-w-6 rounded-full px-1.5 py-0.5 text-xs',
                      activa ? 'bg-primario-suave text-primario' : 'bg-superficie text-etiqueta',
                    )}
                  >
                    {p.contador}
                  </span>
                )}
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Panel de una pestaña: role="tabpanel"; solo renderiza su contenido cuando está activo. */
export function PanelPestana<T extends string>({ id, valor, activo, children, className }: PanelPestanaProps<T>) {
  const visible = valor === activo
  return (
    <div
      role="tabpanel"
      id={idPanel(id, valor)}
      aria-labelledby={idPestana(id, valor)}
      tabIndex={0}
      hidden={!visible}
      className={className}
    >
      {visible && children}
    </div>
  )
}
