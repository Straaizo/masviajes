import { useMemo, useState } from 'react'
import type { OrdenTabla, PaginacionTabla } from '@/componentes/ui'

export type Comparadores<T> = Record<string, (a: T, b: T) => number>

/**
 * Orden y paginación en memoria para TablaResponsive.
 * `claveReinicio` vuelve a la página 1 cuando cambia (p. ej. los filtros serializados).
 */
export function useTablaLocal<T>(
  filas: readonly T[],
  comparadores: Comparadores<T>,
  ordenInicial: OrdenTabla,
  { tamanoPagina = 20, claveReinicio = '' }: { tamanoPagina?: number; claveReinicio?: string } = {},
) {
  const [orden, setOrden] = useState<OrdenTabla>(ordenInicial)
  const [pagina, setPagina] = useState(1)
  const [reinicioPrevio, setReinicioPrevio] = useState(claveReinicio)
  if (reinicioPrevio !== claveReinicio) {
    setReinicioPrevio(claveReinicio)
    setPagina(1)
  }

  const ordenadas = useMemo(() => {
    const comparar = comparadores[orden.clave]
    if (!comparar) return [...filas]
    const signo = orden.direccion === 'asc' ? 1 : -1
    return [...filas].sort((a, b) => comparar(a, b) * signo)
  }, [filas, comparadores, orden])

  const ultima = Math.max(1, Math.ceil(ordenadas.length / tamanoPagina))
  const actual = Math.min(pagina, ultima)
  const visibles = ordenadas.slice((actual - 1) * tamanoPagina, actual * tamanoPagina)

  function alOrdenar(clave: string) {
    setOrden((o) => (o.clave === clave ? { clave, direccion: o.direccion === 'asc' ? 'desc' : 'asc' } : { clave, direccion: 'desc' }))
    setPagina(1)
  }

  const paginacion: PaginacionTabla | undefined =
    ordenadas.length > tamanoPagina ? { pagina: actual, tamanoPagina, total: ordenadas.length, alCambiar: setPagina } : undefined

  return { visibles, ordenadas, orden, alOrdenar, paginacion }
}

/** Comparadores frecuentes */
export const porTexto = <T,>(f: (x: T) => string) => (a: T, b: T) => f(a).localeCompare(f(b), 'es')
export const porNumero = <T,>(f: (x: T) => number) => (a: T, b: T) => f(a) - f(b)
