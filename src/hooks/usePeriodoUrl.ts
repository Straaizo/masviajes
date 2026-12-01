import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { esClavePeriodo, fechaIso, rangoAnterior, rangoPeriodo, sumarDias, type ClavePeriodo, type Rango } from '@/lib/periodo'

export interface PeriodoUrl {
  clave: ClavePeriodo
  /** Días inclusivos "YYYY-MM-DD" (para campos fecha y nombres de archivo) */
  desdeIso: string
  hastaIso: string
  rango: Rango
  anterior: Rango
  ahora: Date
  cambiarClave: (clave: ClavePeriodo) => void
  cambiarFechas: (desde: string, hasta: string) => void
}

/** Periodo persistido en la URL (?periodo=semana | personalizado&desde=…&hasta=…). */
export function usePeriodoUrl(porDefecto: ClavePeriodo = 'semana'): PeriodoUrl {
  const [params, setParams] = useSearchParams()
  const [ahora] = useState(() => new Date())
  const crudo = params.get('periodo')
  const clave = esClavePeriodo(crudo) ? crudo : porDefecto
  const desdeParam = params.get('desde')
  const hastaParam = params.get('hasta')

  const { rango, anterior } = useMemo(() => {
    const r = rangoPeriodo(clave, ahora, desdeParam, hastaParam)
    return { rango: r, anterior: rangoAnterior(clave, r, ahora) }
  }, [clave, ahora, desdeParam, hastaParam])

  const desdeIso = fechaIso(rango.desde)
  const hastaIso = fechaIso(sumarDias(rango.hasta, -1))

  function cambiarClave(nueva: ClavePeriodo) {
    setParams(
      (p) => {
        const sig = new URLSearchParams(p)
        sig.set('periodo', nueva)
        if (nueva === 'personalizado') {
          sig.set('desde', desdeIso)
          sig.set('hasta', hastaIso)
        } else {
          sig.delete('desde')
          sig.delete('hasta')
        }
        return sig
      },
      { replace: true },
    )
  }

  function cambiarFechas(desde: string, hasta: string) {
    setParams(
      (p) => {
        const sig = new URLSearchParams(p)
        sig.set('periodo', 'personalizado')
        if (desde) sig.set('desde', desde)
        if (hasta) sig.set('hasta', hasta)
        return sig
      },
      { replace: true },
    )
  }

  return { clave, desdeIso, hastaIso, rango, anterior, ahora, cambiarClave, cambiarFechas }
}
