import { useState, type ChangeEvent, type FocusEvent } from 'react'
import { cn } from '@/lib/cn'
import { formatearNumeroCampo, parsearNumero } from '@/lib/numero'
import { CampoTexto, type CampoTextoProps } from './CampoTexto'

export type CampoNumeroProps = Omit<
  CampoTextoProps,
  'value' | 'defaultValue' | 'onChange' | 'type' | 'inputMode' | 'min' | 'max' | 'adorno'
> & {
  valor: number | null
  alCambiar: (valor: number | null) => void
  /** Decimales permitidos; 0 = entero (teclado numérico) */
  decimales?: number
  /** Unidad fija a la derecha: "L", "km" */
  unidad?: string
  min?: number
  max?: number
  /** Sin punto de miles (años, códigos): "2022" */
  sinMiles?: boolean
}

/**
 * Campo numérico chileno: acepta coma decimal y punto de miles, devuelve number (o null si está vacío).
 * Formatea al salir del campo ("38,2", "84.312"). Si el valor queda fuera de min/max muestra un error propio
 * (el `error` recibido por props tiene prioridad).
 */
export function CampoNumero({
  valor,
  alCambiar,
  decimales = 0,
  unidad,
  min,
  max,
  sinMiles,
  error,
  className,
  onBlur,
  onFocus,
  ...resto
}: CampoNumeroProps) {
  const formatear = (n: number | null | undefined) => (sinMiles ? (n === null || n === undefined ? '' : String(n)) : formatearNumeroCampo(n ?? null, decimales))
  const [texto, setTexto] = useState(() => formatear(valor))
  const [valorPrevio, setValorPrevio] = useState(valor)
  const [editando, setEditando] = useState(false)
  const [fueraDeRango, setFueraDeRango] = useState(false)

  // Si el valor cambia desde fuera (reset del formulario) y no se está escribiendo, se re-formatea
  if (valor !== valorPrevio) {
    setValorPrevio(valor)
    if (!editando) setTexto(formatear(valor))
  }

  function alEscribir(e: ChangeEvent<HTMLInputElement>) {
    const permitidos = min !== undefined && min < 0 ? /[^\d.,-]/g : /[^\d.,]/g
    const nuevo = e.target.value.replace(permitidos, '')
    setTexto(nuevo)
    const numero = parsearNumero(nuevo, decimales)
    setValorPrevio(numero)
    setFueraDeRango(false)
    alCambiar(numero)
  }

  function alSalir(e: FocusEvent<HTMLInputElement>) {
    setEditando(false)
    const numero = parsearNumero(texto, decimales)
    setTexto(formatear(numero))
    setFueraDeRango(numero !== null && ((min !== undefined && numero < min) || (max !== undefined && numero > max)))
    onBlur?.(e)
  }

  const errorRango = fueraDeRango
    ? min !== undefined && max !== undefined
      ? `Ingresa un valor entre ${formatearNumeroCampo(min, decimales)} y ${formatearNumeroCampo(max, decimales)}`
      : min !== undefined
        ? `El mínimo es ${formatearNumeroCampo(min, decimales)}`
        : `El máximo es ${formatearNumeroCampo(max ?? 0, decimales)}`
    : undefined

  return (
    <CampoTexto
      {...resto}
      type="text"
      inputMode={decimales > 0 ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={texto}
      onChange={alEscribir}
      onFocus={(e) => {
        setEditando(true)
        onFocus?.(e)
      }}
      onBlur={alSalir}
      error={error ?? errorRango}
      className={cn('[&_input]:cifras', className)}
      adorno={unidad ? <span className="px-3 text-base text-texto-2">{unidad}</span> : undefined}
    />
  )
}
