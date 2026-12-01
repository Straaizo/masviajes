import { Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { desplazarPeriodo, nombrePeriodo, periodoActual } from '@/lib/periodo'

export interface SelectorMesProps {
  /** 'aaaa-mm' */
  valor: string
  alCambiar: (valor: string) => void
  /** Mes más antiguo elegible (default: 23 meses antes del máximo) */
  minimo?: string
  /** Mes más reciente elegible (default: mes actual) */
  maximo?: string
  /** 44 px de alto y texto 14 (filas de filtros); default 52 px */
  compacto?: boolean
  /** Nombre accesible del grupo (default "Mes") */
  etiqueta?: string
  className?: string
}

/** "‹ Noviembre 2026 ›": flechas de 44 px y el nombre abre la lista de meses (Esc cierra). */
export function SelectorMes({ valor, alCambiar, minimo, maximo, compacto, etiqueta = 'Mes', className }: SelectorMesProps) {
  const id = useId()
  const max = maximo ?? periodoActual()
  const min = minimo ?? desplazarPeriodo(max, -23)
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)
  const disparador = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLUListElement>(null)

  const meses: string[] = []
  for (let p = max; p >= min && meses.length < 120; p = desplazarPeriodo(p, -1)) meses.push(p)

  useEffect(() => {
    if (!abierto) return
    lista.current?.querySelector<HTMLButtonElement>('[aria-current="true"], button')?.focus()
    function alPresionarFuera(e: PointerEvent) {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', alPresionarFuera)
    return () => document.removeEventListener('pointerdown', alPresionarFuera)
  }, [abierto])

  function elegir(p: string) {
    alCambiar(p)
    setAbierto(false)
    disparador.current?.focus()
  }

  function alTeclearLista(e: KeyboardEvent<HTMLUListElement>) {
    const botones = [...(lista.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    const actual = botones.indexOf(document.activeElement as HTMLButtonElement)
    let destino: number | null = null
    if (e.key === 'ArrowDown') destino = Math.min(botones.length - 1, actual + 1)
    else if (e.key === 'ArrowUp') destino = Math.max(0, actual - 1)
    else if (e.key === 'Home') destino = 0
    else if (e.key === 'End') destino = botones.length - 1
    else if (e.key === 'Escape') {
      e.preventDefault()
      setAbierto(false)
      disparador.current?.focus()
      return
    } else if (e.key === 'Tab') setAbierto(false)
    if (destino === null) return
    e.preventDefault()
    botones[destino]?.focus()
  }

  const alto = compacto ? 'h-tactil text-sm' : 'h-input text-base'
  const flecha =
    'grid size-tactil shrink-0 place-items-center rounded-[10px] text-etiqueta transition-colors hover:bg-fondo disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent'

  return (
    <div
      ref={contenedor}
      role="group"
      aria-label={etiqueta}
      className={cn('relative flex items-center gap-1 rounded-input border border-borde-input bg-superficie px-1', alto, className)}
    >
      <button
        type="button"
        aria-label="Mes anterior"
        disabled={valor <= min}
        onClick={() => alCambiar(desplazarPeriodo(valor, -1))}
        className={flecha}
      >
        <ChevronLeft aria-hidden="true" size={20} strokeWidth={2} />
      </button>
      <button
        ref={disparador}
        type="button"
        aria-haspopup="true"
        aria-expanded={abierto}
        aria-controls={`${id}-lista`}
        onClick={() => setAbierto((a) => !a)}
        className="flex min-h-tactil min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2 font-semibold text-texto hover:bg-fondo"
      >
        <span className="truncate" aria-live="polite">
          {nombrePeriodo(valor)}
        </span>
        <ChevronDown aria-hidden="true" size={16} strokeWidth={2} className="shrink-0 text-texto-2" />
      </button>
      <button
        type="button"
        aria-label="Mes siguiente"
        disabled={valor >= max}
        onClick={() => alCambiar(desplazarPeriodo(valor, 1))}
        className={flecha}
      >
        <ChevronRight aria-hidden="true" size={20} strokeWidth={2} />
      </button>

      {abierto && (
        <ul
          ref={lista}
          id={`${id}-lista`}
          aria-label="Elige un mes"
          onKeyDown={alTeclearLista}
          className="absolute top-full right-0 left-0 z-40 mt-1 max-h-72 overflow-y-auto rounded-input border border-borde bg-superficie py-1 shadow-lg"
        >
          {meses.map((p) => {
            const elegido = p === valor
            return (
              <li key={p}>
                <button
                  type="button"
                  aria-current={elegido || undefined}
                  onClick={() => elegir(p)}
                  className={cn(
                    'flex min-h-tactil w-full items-center gap-3 px-4 text-left text-base hover:bg-primario-suave focus-visible:outline-offset-[-2px]',
                    elegido && 'font-semibold',
                  )}
                >
                  <span className="flex-1">{nombrePeriodo(p)}</span>
                  {elegido && <Check aria-hidden="true" size={18} strokeWidth={2} className="text-primario" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
