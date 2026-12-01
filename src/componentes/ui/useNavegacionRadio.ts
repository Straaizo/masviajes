import { useRef, type KeyboardEvent } from 'react'

/**
 * Roving tabindex para grupos de radio (ControlSegmentado, SelectorChips):
 * solo la opción seleccionada (o la primera) entra en el orden de Tab; las flechas mueven y seleccionan.
 */
export function useNavegacionRadio<T>(valores: readonly T[], valor: T | null, alCambiar: (valor: T) => void) {
  const elementos = useRef<(HTMLElement | null)[]>([])
  const seleccionado = valor === null ? -1 : valores.indexOf(valor)
  const indiceTab = seleccionado >= 0 ? seleccionado : 0

  function alTeclear(e: KeyboardEvent<HTMLElement>, indice: number) {
    const total = valores.length
    let destino: number | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') destino = (indice + 1) % total
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') destino = (indice - 1 + total) % total
    else if (e.key === 'Home') destino = 0
    else if (e.key === 'End') destino = total - 1
    if (destino === null) return
    e.preventDefault()
    const nuevo = valores[destino]
    if (nuevo === undefined) return
    alCambiar(nuevo)
    elementos.current[destino]?.focus()
  }

  function registrar(indice: number) {
    return (el: HTMLElement | null) => {
      elementos.current[indice] = el
    }
  }

  return { indiceTab, alTeclear, registrar }
}
