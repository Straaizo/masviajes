import { useMediaQuery } from '@/hooks/useMediaQuery'

/** true desde md (768 px), donde TablaResponsive muestra la tabla en vez de tarjetas. */
export function useEsTabla(): boolean {
  return useMediaQuery('(min-width: 768px)')
}
