import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { clasesCaja } from '@/componentes/ui/estilos'
import { cn } from '@/lib/cn'
import { OPCIONES_PERIODO, esClavePeriodo, textoRango } from '@/lib/periodo'
import type { PeriodoUrl } from '@/hooks/usePeriodoUrl'

/**
 * "Esta semana / Este mes / Últimos 30 días / Personalizado" + Desde/Hasta en personalizado.
 * Bajo md el select ocupa el ancho disponible y el rango se oculta (la página lo muestra como subtítulo).
 */
export function SelectorPeriodo({ periodo, className }: { periodo: PeriodoUrl; className?: string }) {
  const id = useId()
  const { clave, desdeIso, hastaIso, rango, cambiarClave, cambiarFechas } = periodo
  const campoFecha = cn('h-tactil cifras px-3 text-sm', clasesCaja())

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <label htmlFor={id} className="sr-only">
        Periodo
      </label>
      <div className="relative max-md:min-w-0 max-md:flex-1">
        <select
          id={id}
          value={clave}
          onChange={(e) => esClavePeriodo(e.target.value) && cambiarClave(e.target.value)}
          aria-describedby={`${id}-rango`}
          className={cn('h-tactil appearance-none pr-10 pl-4 text-sm font-semibold', clasesCaja())}
        >
          {OPCIONES_PERIODO.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          size={18}
          strokeWidth={2}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-texto-2"
        />
      </div>
      {clave === 'personalizado' ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-etiqueta">
            Desde
            <input
              type="date"
              value={desdeIso}
              max={hastaIso}
              onChange={(e) => cambiarFechas(e.target.value, hastaIso)}
              className={cn(campoFecha, 'w-auto')}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-etiqueta">
            Hasta
            <input
              type="date"
              value={hastaIso}
              min={desdeIso}
              onChange={(e) => cambiarFechas(desdeIso, e.target.value)}
              className={cn(campoFecha, 'w-auto')}
            />
          </label>
          <span id={`${id}-rango`} className="sr-only">
            {textoRango(rango)}
          </span>
        </div>
      ) : (
        <span id={`${id}-rango`} className="text-sm text-texto-2 tabular-nums max-md:hidden">
          {textoRango(rango)}
        </span>
      )}
    </div>
  )
}
