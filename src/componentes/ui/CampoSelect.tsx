import { Check, ChevronDown, Search } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { CONSULTA_LG, useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { clasesCaja, clasesEtiqueta } from './estilos'
import { MensajeCampo, TextoEtiqueta } from './MensajeCampo'
import { HojaInferior } from './Modal'

export interface OpcionSelect<T extends string> {
  valor: T
  etiqueta: string
  /** Texto secundario (p. ej. patente, RUT) */
  detalle?: string
}

export interface CampoSelectProps<T extends string> {
  etiqueta: string
  opciones: readonly OpcionSelect<T>[]
  valor: T | null
  alCambiar: (valor: T) => void
  /** "Elige un vehículo" */
  placeholder?: string
  error?: string
  ayuda?: string
  opcional?: boolean
  deshabilitado?: boolean
  /** Agrega un <input type="hidden"> para formularios nativos */
  name?: string
  id?: string
  className?: string
}

const UMBRAL_BUSCADOR = 8

/**
 * Selector de una opción. Bajo lg abre una HojaInferior (con buscador si hay más de 8 opciones);
 * desde lg es un combobox ARIA con lista anclada (flechas, Enter elige, Esc cierra).
 */
export function CampoSelect<T extends string>({
  etiqueta,
  opciones,
  valor,
  alCambiar,
  placeholder = 'Elige una opción',
  error,
  ayuda,
  opcional,
  deshabilitado,
  name,
  id,
  className,
}: CampoSelectProps<T>) {
  const idGenerado = useId()
  const idCampo = id ?? idGenerado
  const idLista = `${idCampo}-lista`
  const esEscritorio = useMediaQuery(CONSULTA_LG)
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const contenedor = useRef<HTMLDivElement>(null)
  const disparador = useRef<HTMLButtonElement>(null)
  const seleccionada = opciones.find((o) => o.valor === valor)
  const describedBy = error || ayuda ? `${idCampo}-desc` : undefined

  // Cierra el popover al hacer clic fuera
  useEffect(() => {
    if (!abierto || !esEscritorio) return
    function alPresionarFuera(e: PointerEvent) {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', alPresionarFuera)
    return () => document.removeEventListener('pointerdown', alPresionarFuera)
  }, [abierto, esEscritorio])

  function abrir() {
    setActivo(Math.max(0, opciones.findIndex((o) => o.valor === valor)))
    setBusqueda('')
    setAbierto(true)
  }

  function elegir(nuevo: T) {
    alCambiar(nuevo)
    setAbierto(false)
    if (esEscritorio) disparador.current?.focus()
  }

  function alTeclear(e: KeyboardEvent<HTMLButtonElement>) {
    if (!esEscritorio) return
    if (!abierto) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        abrir()
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActivo((i) => Math.min(opciones.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActivo((i) => Math.max(0, i - 1))
    } else if (e.key === 'Home') {
      e.preventDefault()
      setActivo(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      setActivo(opciones.length - 1)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const opcion = opciones[activo]
      if (opcion) elegir(opcion.valor)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setAbierto(false)
    } else if (e.key === 'Tab') {
      setAbierto(false)
    }
  }

  const filtradas = busqueda
    ? opciones.filter((o) =>
        `${o.etiqueta} ${o.detalle ?? ''}`.toLowerCase().includes(busqueda.trim().toLowerCase()),
      )
    : opciones

  return (
    <div ref={contenedor} className={cn('relative flex flex-col gap-1.5', className)}>
      <span id={`${idCampo}-et`} className={clasesEtiqueta}>
        <TextoEtiqueta etiqueta={etiqueta} opcional={opcional} />
      </span>
      {name && <input type="hidden" name={name} value={valor ?? ''} />}
      <button
        ref={disparador}
        id={idCampo}
        type="button"
        role="combobox"
        aria-labelledby={`${idCampo}-et`}
        aria-describedby={describedBy}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={idLista}
        aria-activedescendant={abierto && esEscritorio ? `${idLista}-${activo}` : undefined}
        aria-invalid={error ? true : undefined}
        disabled={deshabilitado}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={alTeclear}
        className={cn('flex h-input items-center gap-2 px-4 text-left', clasesCaja(!!error))}
      >
        <span className={cn('min-w-0 flex-1 truncate', !seleccionada && 'text-texto-2')}>
          {seleccionada ? seleccionada.etiqueta : placeholder}
          {seleccionada?.detalle && <span className="text-sm text-texto-2"> · {seleccionada.detalle}</span>}
        </span>
        <ChevronDown
          aria-hidden="true"
          size={20}
          strokeWidth={2}
          className={cn('shrink-0 text-texto-2 transition-transform', abierto && esEscritorio && 'rotate-180')}
        />
      </button>
      <MensajeCampo id={`${idCampo}-desc`} error={error} ayuda={ayuda} />

      {esEscritorio && abierto && (
        <ul
          id={idLista}
          role="listbox"
          aria-labelledby={`${idCampo}-et`}
          className="absolute top-full right-0 left-0 z-40 mt-1 max-h-72 overflow-y-auto rounded-input border border-borde bg-superficie py-1 shadow-lg"
        >
          {opciones.map((op, i) => {
            const elegida = op.valor === valor
            return (
              <li
                key={op.valor}
                id={`${idLista}-${i}`}
                role="option"
                aria-selected={elegida}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => elegir(op.valor)}
                onPointerEnter={() => setActivo(i)}
                className={cn(
                  'flex min-h-tactil cursor-pointer items-center gap-3 px-4 py-2',
                  i === activo && 'bg-primario-suave',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{op.etiqueta}</span>
                  {op.detalle && <span className="block truncate text-sm text-texto-2">{op.detalle}</span>}
                </span>
                {elegida && <Check aria-hidden="true" size={18} strokeWidth={2} className="shrink-0 text-primario" />}
              </li>
            )
          })}
        </ul>
      )}

      {!esEscritorio && (
        <HojaInferior abierto={abierto} alCerrar={() => setAbierto(false)} titulo={etiqueta}>
          {opciones.length > UMBRAL_BUSCADOR && (
            <div className="relative mb-3">
              <Search
                aria-hidden="true"
                size={20}
                strokeWidth={2}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-texto-2"
              />
              <input
                type="search"
                aria-label={`Buscar en ${etiqueta.toLowerCase()}`}
                placeholder="Buscar"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className={cn('h-input pr-4 pl-12', clasesCaja())}
              />
            </div>
          )}
          <ul id={idLista} role="listbox" aria-label={etiqueta} className="-mx-5 flex flex-col">
            {filtradas.map((op) => {
              const elegida = op.valor === valor
              return (
                <li key={op.valor} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={elegida}
                    data-autofocus={elegida || undefined}
                    onClick={() => elegir(op.valor)}
                    className="flex min-h-14 w-full items-center gap-3 px-5 py-2 text-left hover:bg-fondo focus-visible:outline-offset-[-2px]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate', elegida && 'font-semibold')}>{op.etiqueta}</span>
                      {op.detalle && <span className="block truncate text-sm text-texto-2">{op.detalle}</span>}
                    </span>
                    {elegida && <Check aria-hidden="true" size={20} strokeWidth={2} className="shrink-0 text-primario" />}
                  </button>
                </li>
              )
            })}
            {filtradas.length === 0 && <li className="px-5 py-4 text-sm text-texto-2">Sin resultados</li>}
          </ul>
        </HojaInferior>
      )}
    </div>
  )
}
