import { SlidersHorizontal, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Boton, HojaInferior } from '@/componentes/ui'
import { CONSULTA_LG, useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'

export interface BarraFiltrosProps {
  /** Campos de filtro (se muestran en grilla desde lg y en HojaInferior bajo lg) */
  children: ReactNode
  /** Contenido siempre visible sobre los filtros (p. ej. chips de estado o un interruptor) */
  siempreVisible?: ReactNode
  /**
   * Buscador (CampoTexto con `ocultarEtiqueta`): desde lg ocupa 2 columnas de la grilla;
   * bajo lg va en la misma fila que el botón de filtros (solo icono).
   */
  buscador?: ReactNode
  /** Cantidad de filtros activos (sin contar `siempreVisible` ni el buscador) */
  activos: number
  alLimpiar: () => void
  /** Clases extra de la grilla de escritorio (p. ej. columnas fijas desde xl para que todo quepa en una fila) */
  claseGrilla?: string
}

/**
 * Filtros de listado (spec 1.7): desde lg en una grilla sobre la tabla con "Limpiar filtros";
 * bajo lg un botón "Filtros (n)" que abre una HojaInferior con "Limpiar" / "Ver resultados".
 */
export function BarraFiltros({ children, siempreVisible, buscador, activos, alLimpiar, claseGrilla }: BarraFiltrosProps) {
  const esEscritorio = useMediaQuery(CONSULTA_LG)
  const [abierta, setAbierta] = useState(false)
  const textoFiltros = activos > 0 ? `Filtros (${activos})` : 'Filtros'

  if (esEscritorio) {
    return (
      <div className="flex flex-col gap-3">
        {siempreVisible}
        <div role="group" aria-label="Filtros" className={cn('grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] items-end gap-3', claseGrilla)}>
          {buscador && <div className={cn('col-span-2', claseGrilla && 'xl:col-span-1')}>{buscador}</div>}
          {children}
          <div>
            <Boton
              variante="fantasma"
              tamano="normal"
              icono={<X aria-hidden="true" size={18} strokeWidth={2} />}
              onClick={alLimpiar}
              disabled={activos === 0}
              className="h-input w-full justify-start"
            >
              Limpiar filtros
            </Boton>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {siempreVisible}
      <div className="flex items-end gap-2">
        {buscador && <div className="min-w-0 flex-1">{buscador}</div>}
        {buscador ? (
          <button
            type="button"
            aria-label={textoFiltros}
            aria-haspopup="dialog"
            onClick={() => setAbierta(true)}
            className="relative grid size-input shrink-0 place-items-center rounded-input border border-borde-input bg-superficie text-texto hover:bg-fondo"
          >
            <SlidersHorizontal aria-hidden="true" size={20} strokeWidth={2} />
            {activos > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-primario px-1 text-xs font-bold text-white tabular-nums"
              >
                {activos}
              </span>
            )}
          </button>
        ) : (
          <Boton
            variante="secundario"
            tamano="normal"
            icono={<SlidersHorizontal aria-hidden="true" size={18} strokeWidth={2} />}
            aria-haspopup="dialog"
            onClick={() => setAbierta(true)}
          >
            {textoFiltros}
          </Boton>
        )}
      </div>
      <HojaInferior
        abierto={abierta}
        alCerrar={() => setAbierta(false)}
        titulo="Filtros"
        acciones={
          <>
            <Boton variante="secundario" onClick={alLimpiar} disabled={activos === 0}>
              Limpiar
            </Boton>
            <Boton onClick={() => setAbierta(false)}>Ver resultados</Boton>
          </>
        }
      >
        <div className="flex flex-col gap-4">{children}</div>
      </HojaInferior>
    </div>
  )
}
