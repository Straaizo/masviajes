import { Ellipsis, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { HojaInferior } from './Modal'

export interface AccionMenu {
  texto: string
  icono?: LucideIcon
  alPresionar: () => void
  /** Texto en rojo (acciones destructivas) */
  peligro?: boolean
  /** Motivo por el que no se puede usar; la acción queda visible pero deshabilitada */
  deshabilitada?: string
}

export interface MenuAccionesProps {
  /** aria-label del botón ⋯ ("Acciones del viaje VJ-0142") */
  etiqueta: string
  acciones: readonly AccionMenu[]
  /** Texto visible junto al ⋯ ("Opciones"); sin él, solo el ícono */
  texto?: string
  className?: string
}

const CONSULTA_SM = '(min-width: 640px)'

/** Botón ⋯ de 44×44. Bajo sm abre una HojaInferior; desde sm, un popover role="menu" con flechas. */
export function MenuAcciones({ etiqueta, acciones, texto, className }: MenuAccionesProps) {
  const id = useId()
  const esAncho = useMediaQuery(CONSULTA_SM)
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)
  const disparador = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (!abierto || !esAncho) return
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus()
    function alPresionarFuera(e: PointerEvent) {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', alPresionarFuera)
    return () => document.removeEventListener('pointerdown', alPresionarFuera)
  }, [abierto, esAncho])

  function ejecutar(accion: AccionMenu) {
    if (accion.deshabilitada) return
    setAbierto(false)
    if (esAncho) disparador.current?.focus()
    accion.alPresionar()
  }

  function alTeclearMenu(e: KeyboardEvent<HTMLUListElement>) {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const actual = items.indexOf(document.activeElement as HTMLElement)
    let destino: number | null = null
    if (e.key === 'ArrowDown') destino = (actual + 1) % items.length
    else if (e.key === 'ArrowUp') destino = (actual - 1 + items.length) % items.length
    else if (e.key === 'Home') destino = 0
    else if (e.key === 'End') destino = items.length - 1
    else if (e.key === 'Escape') {
      e.preventDefault()
      setAbierto(false)
      disparador.current?.focus()
      return
    } else if (e.key === 'Tab') setAbierto(false)
    if (destino === null) return
    e.preventDefault()
    items[destino]?.focus()
  }

  function contenidoAccion(a: AccionMenu, idx: number) {
    const Icono = a.icono
    return (
      <>
        {Icono && <Icono aria-hidden="true" size={20} strokeWidth={2} className="shrink-0" />}
        <span className="flex min-w-0 flex-1 flex-col">
          <span>{a.texto}</span>
          {a.deshabilitada && (
            <span id={`${id}-motivo-${idx}`} className="text-xs font-normal text-texto-2">
              {a.deshabilitada}
            </span>
          )}
        </span>
      </>
    )
  }

  const clasesItem = (a: AccionMenu) =>
    cn(
      'flex min-h-tactil w-full items-center gap-3 text-left text-base font-medium focus-visible:outline-offset-[-2px]',
      a.peligro ? 'text-peligro' : 'text-texto',
      a.deshabilitada ? 'cursor-not-allowed opacity-60' : a.peligro ? 'hover:bg-peligro-suave' : 'hover:bg-fondo',
    )

  return (
    <div ref={contenedor} className={cn('relative inline-flex', className)}>
      <button
        ref={disparador}
        type="button"
        aria-label={etiqueta}
        aria-haspopup={esAncho ? 'menu' : 'dialog'}
        aria-expanded={abierto}
        aria-controls={abierto && esAncho ? `${id}-menu` : undefined}
        onClick={() => setAbierto((a) => !a)}
        className={cn(
          'inline-flex h-tactil min-w-tactil items-center justify-center gap-1.5 rounded-input text-etiqueta transition-colors hover:bg-fondo',
          texto && 'h-9 min-w-0 rounded-full border border-borde bg-superficie px-3 text-sm font-semibold hover:bg-segmento',
        )}
      >
        {texto && <span aria-hidden="true">{texto}</span>}
        <Ellipsis aria-hidden="true" size={20} strokeWidth={2} />
      </button>

      {esAncho && abierto && (
        <ul
          ref={menu}
          id={`${id}-menu`}
          role="menu"
          aria-label={etiqueta}
          onKeyDown={alTeclearMenu}
          className="absolute top-full right-0 z-40 mt-1 min-w-56 rounded-input border border-borde bg-superficie py-1 shadow-lg"
        >
          {acciones.map((a, i) => (
            <li key={a.texto} role="none">
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-disabled={a.deshabilitada ? true : undefined}
                aria-describedby={a.deshabilitada ? `${id}-motivo-${i}` : undefined}
                onClick={() => ejecutar(a)}
                className={cn(clasesItem(a), 'px-4 py-2 text-sm')}
              >
                {contenidoAccion(a, i)}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!esAncho && (
        <HojaInferior abierto={abierto} alCerrar={() => setAbierto(false)} titulo={etiqueta}>
          <ul className="-mx-5 flex flex-col">
            {acciones.map((a, i) => (
              <li key={a.texto}>
                <button
                  type="button"
                  aria-disabled={a.deshabilitada ? true : undefined}
                  aria-describedby={a.deshabilitada ? `${id}-motivo-${i}` : undefined}
                  onClick={() => ejecutar(a)}
                  className={cn(clasesItem(a), 'min-h-14 px-5 py-2')}
                >
                  {contenidoAccion(a, i)}
                </button>
              </li>
            ))}
          </ul>
        </HojaInferior>
      )}
    </div>
  )
}
