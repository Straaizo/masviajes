import { useId, useState, type FocusEvent, type KeyboardEvent, type Ref } from 'react'
import { CampoTexto } from '@/componentes/ui'
import type { PasajeroFrecuente } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { normalizar } from '@/lib/texto'

const MAXIMO_SUGERENCIAS = 6

export interface CampoPasajeroProps {
  id: string
  valor: string
  alCambiar: (valor: string) => void
  /** Al elegir un frecuente: completa teléfono y empresa */
  alElegir: (pasajero: PasajeroFrecuente) => void
  frecuentes: readonly PasajeroFrecuente[]
  /** Nombre de la empresa para la línea secundaria */
  nombreEmpresa: (empresaId: string) => string
  error?: string
  deshabilitado?: boolean
  ref?: Ref<HTMLInputElement>
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void
}

/** "Nombre del pasajero" con autocompletar de pasajeros frecuentes (combobox ARIA, filas de 56 px). */
export function CampoPasajero({
  id,
  valor,
  alCambiar,
  alElegir,
  frecuentes,
  nombreEmpresa,
  error,
  deshabilitado,
  ref,
  onBlur,
}: CampoPasajeroProps) {
  const idLista = `${useId()}-frecuentes`
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(-1)
  const texto = normalizar(valor)
  const sugerencias = texto
    ? frecuentes.filter((p) => normalizar(p.nombre).includes(texto) && normalizar(p.nombre) !== texto).slice(0, MAXIMO_SUGERENCIAS)
    : []
  const visible = abierto && sugerencias.length > 0

  function elegir(p: PasajeroFrecuente) {
    alElegir(p)
    setAbierto(false)
    setActivo(-1)
  }

  function alTeclear(e: KeyboardEvent<HTMLInputElement>) {
    if (!visible) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActivo((i) => Math.min(sugerencias.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActivo((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' && activo >= 0) {
      e.preventDefault()
      const p = sugerencias[activo]
      if (p) elegir(p)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setAbierto(false)
    }
  }

  return (
    <div className="relative">
      <CampoTexto
        id={id}
        ref={ref}
        etiqueta="Nombre del pasajero"
        placeholder="Escribe para buscar frecuentes"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={idLista}
        aria-activedescendant={visible && activo >= 0 ? `${idLista}-${activo}` : undefined}
        value={valor}
        error={error}
        disabled={deshabilitado}
        onChange={(e) => {
          alCambiar(e.target.value)
          setAbierto(true)
          setActivo(-1)
        }}
        onFocus={() => setAbierto(true)}
        onBlur={(e) => {
          setAbierto(false)
          onBlur?.(e)
        }}
        onKeyDown={alTeclear}
      />
      <ul
        id={idLista}
        role="listbox"
        aria-label="Pasajeros frecuentes"
        hidden={!visible}
        className="absolute top-[calc(100%-4px)] right-0 left-0 z-40 mt-1 max-h-80 overflow-y-auto rounded-input border border-borde bg-superficie py-1 shadow-lg"
      >
        {sugerencias.map((p, i) => (
          <li
            key={p.nombre}
            id={`${idLista}-${i}`}
            role="option"
            aria-selected={i === activo}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => elegir(p)}
            onPointerEnter={() => setActivo(i)}
            className={cn('flex min-h-14 cursor-pointer flex-col justify-center px-4 py-2', i === activo && 'bg-primario-suave')}
          >
            <span className="truncate font-medium">{p.nombre}</span>
            <span className="truncate text-sm text-texto-2">
              {[p.telefono, nombreEmpresa(p.empresa_id)].filter(Boolean).join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
