import { useState } from 'react'
import { PanelPestana, Pestanas } from '@/componentes/ui'
import type { ViajeDetallado } from '@/datos/consultas'
import { CONSULTA_LG, useMediaQuery } from '@/hooks/useMediaQuery'
import { COLUMNAS, LIMITE_EN_CURSO, minutosEnCurso, type ColumnaTablero } from './despacho'
import { TarjetaDespacho, type AccionDespacho } from './TarjetaDespacho'

export interface TableroDespachoProps {
  grupos: Record<ColumnaTablero, ViajeDetallado[]>
  ahora: Date
  base: string
  alAccion: (accion: AccionDespacho, viaje: ViajeDetallado) => void
  /** Ids con destello (cambiaron de columna) */
  destacados?: ReadonlySet<string>
  cargando?: boolean
}

function Esqueleto() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i} className="h-28 rounded-input bg-superficie motion-safe:animate-pulse" />
      ))}
    </div>
  )
}

/** Tablero: pestañas con contador bajo lg, 3 columnas iguales desde lg que crecen con la página (spec UX §4.4). */
export function TableroDespacho({ grupos, ahora, base, alAccion, destacados, cargando }: TableroDespachoProps) {
  const esEscritorio = useMediaQuery(CONSULTA_LG)
  const hayLargo = grupos.en_curso.some((v) => minutosEnCurso(v, ahora) > LIMITE_EN_CURSO)
  const [pestana, setPestana] = useState<ColumnaTablero>(hayLargo ? 'en_curso' : 'programados')

  const lista = (columna: ColumnaTablero, vacio: string, conEstado: boolean) =>
    cargando ? (
      <Esqueleto />
    ) : grupos[columna].length === 0 ? (
      <p className="py-8 text-center text-sm text-texto-2">{vacio}</p>
    ) : (
      <ul className="flex flex-col gap-2">
        {grupos[columna].map((v) => (
          <li key={v.id}>
            <TarjetaDespacho
              viaje={v}
              ahora={ahora}
              base={base}
              alAccion={alAccion}
              conEstado={conEstado}
              destacada={destacados?.has(v.id)}
            />
          </li>
        ))}
      </ul>
    )

  if (!esEscritorio) {
    return (
      <div className="flex flex-col gap-3">
        <Pestanas
          id="tablero"
          etiqueta="Estado de los viajes"
          pestanas={COLUMNAS.map((c) => ({ valor: c.valor, etiqueta: c.etiqueta, contador: grupos[c.valor].length }))}
          valor={pestana}
          alCambiar={setPestana}
          variante="apilada"
        />
        {COLUMNAS.map((c) => (
          <PanelPestana key={c.valor} id="tablero" valor={c.valor} activo={pestana} className="rounded-input outline-offset-4">
            <h2 className="sr-only">{c.etiqueta}</h2>
            {lista(c.valor, c.vacio, true)}
          </PanelPestana>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 items-start gap-4">
      {COLUMNAS.map((c) => (
        <section
          key={c.valor}
          aria-labelledby={`columna-${c.valor}`}
          className="flex min-h-48 flex-col rounded-tarjeta bg-segmento"
        >
          <h2 id={`columna-${c.valor}`} className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 text-base font-bold">
            {c.etiqueta}
            <span className="cifras grid h-7 min-w-7 place-items-center rounded-full bg-superficie px-2 text-sm text-etiqueta">
              {grupos[c.valor].length}
            </span>
          </h2>
          <div className="flex-1 px-3 pb-3">{lista(c.valor, c.vacio, false)}</div>
        </section>
      ))}
    </div>
  )
}
