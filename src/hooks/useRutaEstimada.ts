import { useEffect, useState } from 'react'
import { calcularRuta, ErrorMapas } from '@/datos/mapas'
import type { EstimacionRuta } from '@/lib/rutas'
import { normalizar } from '@/lib/texto'

export type EstadoRuta =
  | { estado: 'vacio' }
  | { estado: 'calculando' }
  | { estado: 'listo'; ruta: EstimacionRuta }
  | { estado: 'error'; mensaje: string }

/** Espera tras dejar de escribir antes de consultar (evita una consulta por tecla). */
const DEMORA_MS = 500
const LARGO_MINIMO = 4

interface OpcionesRuta {
  /** false: no calcula (p. ej. formulario bloqueado) */
  activo?: boolean
  /** Estimación ya guardada para estas direcciones: se reutiliza sin volver a consultar */
  guardada?: { origen: string; destino: string; ruta: EstimacionRuta | null }
}

/** Estima km y minutos entre origen y destino mientras se escriben (Google Maps o estimación local). */
export function useRutaEstimada(origen: string, destino: string, { activo = true, guardada }: OpcionesRuta = {}): EstadoRuta {
  const o = origen.trim()
  const d = destino.trim()
  const clave = `${normalizar(o)}|${normalizar(d)}`
  const completo = activo && o.length >= LARGO_MINIMO && d.length >= LARGO_MINIMO
  const reutilizable =
    guardada?.ruta && normalizar(guardada.origen) === normalizar(o) && normalizar(guardada.destino) === normalizar(d)
      ? guardada.ruta
      : null
  const hayGuardada = reutilizable !== null
  const [resultado, setResultado] = useState<{ clave: string; ruta?: EstimacionRuta; error?: string } | null>(null)

  useEffect(() => {
    if (!completo || hayGuardada) return
    const control = new AbortController()
    const espera = setTimeout(() => {
      calcularRuta(o, d, control.signal).then(
        (ruta) => setResultado({ clave, ruta }),
        (e: unknown) => {
          if (e instanceof DOMException && e.name === 'AbortError') return
          setResultado({ clave, error: e instanceof ErrorMapas ? e.message : 'No pudimos calcular la ruta.' })
        },
      )
    }, DEMORA_MS)
    return () => {
      clearTimeout(espera)
      control.abort()
    }
  }, [o, d, clave, completo, hayGuardada])

  if (!completo) return { estado: 'vacio' }
  if (reutilizable) return { estado: 'listo', ruta: reutilizable }
  if (resultado?.clave !== clave) return { estado: 'calculando' }
  return resultado.ruta ? { estado: 'listo', ruta: resultado.ruta } : { estado: 'error', mensaje: resultado.error ?? '' }
}
