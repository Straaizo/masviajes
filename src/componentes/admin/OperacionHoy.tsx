import { Link } from 'react-router'
import { useViajes, type ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { hoyIso } from '@/lib/periodo'
import { iniciales } from '@/lib/texto'

interface FilaConductor {
  id: string
  nombre: string
  estado: 'en_ruta' | 'asignado' | 'terminado'
  detalle: string
  hechos: number
  total: number
}

const ESTILO_ESTADO: Record<FilaConductor['estado'], { texto: string; clases: string }> = {
  en_ruta: { texto: 'En ruta', clases: 'bg-exito-suave text-exito' },
  asignado: { texto: 'Asignado', clases: 'bg-primario-suave text-primario' },
  terminado: { texto: 'Terminó', clases: 'bg-segmento text-etiqueta' },
}

/** Agrupa los viajes de hoy por conductor: quién va en ruta, quién tiene viajes pendientes y quién terminó. */
function porConductor(viajes: readonly ViajeDetallado[]): FilaConductor[] {
  const grupos = new Map<string, ViajeDetallado[]>()
  for (const v of viajes) {
    if (v.estado === 'cancelado' || !v.conductor_id) continue
    grupos.set(v.conductor_id, [...(grupos.get(v.conductor_id) ?? []), v])
  }
  const orden = { en_ruta: 0, asignado: 1, terminado: 2 }
  return [...grupos.values()]
    .map((lista) => {
      const enCurso = lista.find((v) => v.estado === 'en_curso')
      const proximo = lista.find((v) => v.estado === 'programado')
      const ref = enCurso ?? proximo ?? lista.at(-1)!
      return {
        id: ref.conductor_id!,
        nombre: ref.conductor?.nombre ?? 'Conductor',
        estado: enCurso ? 'en_ruta' : proximo ? 'asignado' : 'terminado',
        detalle: `${proximo && !enCurso && proximo.hora_programada ? `${proximo.hora_programada} · ` : ''}${ref.origen} → ${ref.destino}`,
        hechos: lista.filter((v) => v.estado === 'completado').length,
        total: lista.length,
      } satisfies FilaConductor
    })
    .sort((a, b) => orden[a.estado] - orden[b.estado])
}

/** "Flota ahora": estado de los conductores con viajes hoy. */
export function OperacionHoy({ a }: { a: string }) {
  const viajes = useViajes({ fecha: hoyIso(), orden: 'asc' })
  const filas = viajes ? porConductor(viajes) : undefined
  const enRuta = filas?.filter((f) => f.estado === 'en_ruta').length ?? 0

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex min-h-tactil items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Flota ahora</h2>
        <Link to={a} className="rounded-full border border-primario/30 bg-superficie px-3.5 py-2 text-sm font-semibold text-primario hover:bg-primario-suave">
          Ver despacho
        </Link>
      </div>
      {filas === undefined ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 rounded-full bg-segmento motion-safe:animate-pulse" />
          ))}
        </div>
      ) : filas.length === 0 ? (
        <p className="py-6 text-center text-sm text-texto-2">Sin viajes asignados para hoy.</p>
      ) : (
        <>
          <p className="mb-2 text-sm text-texto-2">
            {enRuta} en ruta · {filas.length} con viajes hoy
          </p>
          <ul className="flex flex-col divide-y divide-borde" aria-label="Conductores con viajes hoy">
            {filas.slice(0, 6).map((f) => {
              const estilo = ESTILO_ESTADO[f.estado]
              return (
                <li key={f.id} className="flex items-center gap-3 py-2.5">
                  <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-full text-xs font-semibold', estilo.clases)}>
                    {iniciales(f.nombre)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{f.nombre}</span>
                    <span className="block truncate text-sm text-texto-2">{f.detalle}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', estilo.clases)}>{estilo.texto}</span>
                    <span className="text-xs whitespace-nowrap text-texto-2">
                      <span className="cifras">{f.hechos}</span> de <span className="cifras">{f.total}</span> viajes
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
          <ProximosViajes viajes={viajes ?? []} />
        </>
      )}
    </div>
  )
}

/** Programados de hoy que aún no salen (los 3 primeros). */
function ProximosViajes({ viajes }: { viajes: readonly ViajeDetallado[] }) {
  const proximos = viajes.filter((v) => v.estado === 'programado').slice(0, 3)
  if (proximos.length === 0) return null
  return (
    <div className="mt-4 border-t border-borde pt-4">
      <h3 className="mb-2 text-sm font-semibold text-texto-2">Próximos viajes</h3>
      <ul className="flex flex-col gap-2" aria-label="Próximos viajes de hoy">
        {proximos.map((v) => (
          <li key={v.id} className="flex items-center gap-3">
            <span className="cifras grid h-10 w-14 shrink-0 place-items-center rounded-full bg-segmento text-sm font-semibold">
              {v.hora_programada ?? '—'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {v.origen} → {v.destino}
              </span>
              <span className="block truncate text-xs text-texto-2">{v.conductor?.nombre ?? 'Sin conductor asignado'}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
