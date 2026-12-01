import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { clasesCaja, clasesEtiqueta } from '@/componentes/ui/estilos'
import { cn } from '@/lib/cn'

export interface SelectFiltroProps<T extends string> {
  etiqueta: string
  valor: T | ''
  alCambiar: (valor: T | '') => void
  opciones: readonly { valor: T; etiqueta: string }[]
  /** Texto de la opción vacía ("Todos") */
  todos?: string
  className?: string
}

/** <select> nativo para filtros simples del admin (spec 2.4). */
export function SelectFiltro<T extends string>({ etiqueta, valor, alCambiar, opciones, todos = 'Todos', className }: SelectFiltroProps<T>) {
  const id = useId()
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className={clasesEtiqueta}>
        {etiqueta}
      </label>
      <div className="relative">
        <select
          id={id}
          value={valor}
          onChange={(e) => alCambiar(e.target.value as T | '')}
          className={cn('h-input appearance-none truncate pr-10 pl-4', clasesCaja())}
        >
          <option value="">{todos}</option>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          size={20}
          strokeWidth={2}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-texto-2"
        />
      </div>
    </div>
  )
}
