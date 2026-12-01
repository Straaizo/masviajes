import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Filtros de un listado guardados en la URL (para compartir, recargar y volver del detalle).
 * Los valores vacíos se quitan de la URL.
 */
export function useFiltrosUrl<K extends string>(claves: readonly K[]) {
  const [params, setParams] = useSearchParams()

  const valores = useMemo(() => {
    const v = {} as Record<K, string>
    for (const c of claves) v[c] = params.get(c) ?? ''
    return v
  }, [params, claves])

  const cambiar = useCallback(
    (cambios: Partial<Record<K, string>>) => {
      setParams(
        (p) => {
          const sig = new URLSearchParams(p)
          for (const [k, val] of Object.entries(cambios) as [K, string | undefined][]) {
            if (val) sig.set(k, val)
            else sig.delete(k)
          }
          return sig
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const limpiar = useCallback(
    (excepto: readonly K[] = []) => {
      setParams(
        (p) => {
          const sig = new URLSearchParams(p)
          for (const c of claves) if (!excepto.includes(c)) sig.delete(c)
          return sig
        },
        { replace: true },
      )
    },
    [setParams, claves],
  )

  /** Cuenta los filtros con valor, sin contar `excluir` */
  const activos = (excluir: readonly K[] = []) => claves.filter((c) => !excluir.includes(c) && valores[c] !== '').length

  return { valores, cambiar, limpiar, activos, serializado: params.toString() }
}

/** Normaliza para búsquedas: minúsculas y sin tildes. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}
