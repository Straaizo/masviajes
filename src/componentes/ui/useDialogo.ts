import { useEffect, useRef, type KeyboardEvent, type SyntheticEvent } from 'react'

export interface OpcionesDialogo {
  abierto: boolean
  alCerrar: () => void
  /**
   * Elige el elemento que recibe el foco al abrir. Por defecto: `[data-autofocus]` dentro del diálogo;
   * si no hay, el foco lo decide el navegador (primer elemento enfocable).
   */
  focoInicial?: (dialogo: HTMLDialogElement) => HTMLElement | null | undefined
}

/**
 * Controla un `<dialog>` nativo con showModal(): foco atrapado y fondo inerte (nativos),
 * Esc llama a `alCerrar` (el estado lo maneja quien abre) y al cerrar devuelve el foco a quien lo abrió.
 * Lo usan Modal, HojaInferior y el drawer del panel admin.
 */
export function useDialogo({ abierto, alCerrar, focoInicial }: OpcionesDialogo) {
  const ref = useRef<HTMLDialogElement>(null)
  const previo = useRef<HTMLElement | null>(null)
  const alCerrarRef = useRef(alCerrar)
  const focoRef = useRef(focoInicial)

  useEffect(() => {
    alCerrarRef.current = alCerrar
    focoRef.current = focoInicial
  })

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) {
      previo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialogo.showModal()
      const destino =
        focoRef.current?.(dialogo) ?? dialogo.querySelector<HTMLElement>('[data-autofocus]')
      destino?.focus()
    } else if (!abierto && dialogo.open) {
      dialogo.close()
      previo.current?.focus()
      previo.current = null
    }
  }, [abierto])

  // Si se desmonta abierto, se cierra y se devuelve el foco
  useEffect(() => {
    const dialogo = ref.current
    return () => {
      if (dialogo?.open) {
        dialogo.close()
        previo.current?.focus()
      }
    }
  }, [])

  const propsDialogo = {
    ref,
    // Esc se maneja en keydown para que el estado de React mande (Chrome a veces ignora preventDefault en cancel)
    onKeyDown: (e: KeyboardEvent<HTMLDialogElement>) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        alCerrarRef.current()
      }
    },
    // Gesto "atrás" de Android u otras solicitudes de cierre del sistema
    onCancel: (e: SyntheticEvent<HTMLDialogElement>) => {
      e.preventDefault()
      alCerrarRef.current()
    },
  }

  return { ref, propsDialogo }
}
