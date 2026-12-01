import { useCallback, useSyncExternalStore } from 'react'

/** true si la media query se cumple. En SSR/pruebas sin matchMedia devuelve `porDefecto`. */
export function useMediaQuery(consulta: string, porDefecto = false): boolean {
  const suscribir = useCallback(
    (aviso: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const mql = window.matchMedia(consulta)
      mql.addEventListener('change', aviso)
      return () => mql.removeEventListener('change', aviso)
    },
    [consulta],
  )
  return useSyncExternalStore(
    suscribir,
    () => (typeof window.matchMedia === 'function' ? window.matchMedia(consulta).matches : porDefecto),
    () => porDefecto,
  )
}

/** Desde el breakpoint lg (1024 px). */
export const CONSULTA_MD = '(min-width: 768px)'
export const CONSULTA_LG = '(min-width: 1024px)'
/** Puntero táctil (teléfono/tablet). */
export const CONSULTA_TACTIL = '(pointer: coarse)'
