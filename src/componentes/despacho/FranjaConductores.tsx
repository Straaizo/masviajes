import type { ViajeDetallado } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { iniciales } from '@/lib/texto'
import type { Usuario } from '@/tipos/modelo'

interface EstadoConductor {
  id: string
  nombre: string
  texto: string
  /** Libre pero con un viaje que ya debió salir */
  atrasado?: boolean
}

const minutosDe = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** Separa a los conductores activos en libres y en viaje, con lo que cada uno tiene por delante hoy. */
function agrupar(conductores: readonly Usuario[], viajes: readonly ViajeDetallado[], ahora: Date) {
  const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes()
  const libres: EstadoConductor[] = []
  const enViaje: EstadoConductor[] = []
  for (const c of conductores) {
    const propios = viajes.filter((v) => v.conductor_id === c.id)
    const enCurso = propios.find((v) => v.estado === 'en_curso')
    if (enCurso) {
      enViaje.push({ id: c.id, nombre: c.nombre, texto: `Hacia ${enCurso.destino.split(',')[0]}` })
      continue
    }
    const proximo = propios
      .filter((v) => v.estado === 'programado' && v.hora_programada)
      .sort((a, b) => (a.hora_programada ?? '').localeCompare(b.hora_programada ?? ''))[0]
    if (!proximo?.hora_programada) libres.push({ id: c.id, nombre: c.nombre, texto: 'Sin más viajes hoy' })
    else if (minutosDe(proximo.hora_programada) < minutosAhora)
      libres.push({ id: c.id, nombre: c.nombre, texto: `Atrasado: debía salir a las ${proximo.hora_programada}`, atrasado: true })
    else libres.push({ id: c.id, nombre: c.nombre, texto: `Próximo viaje a las ${proximo.hora_programada}` })
  }
  // Los atrasados primero: son los que hay que resolver
  libres.sort((a, b) => Number(!!b.atrasado) - Number(!!a.atrasado))
  return { libres, enViaje }
}

function Grupo({ titulo, color, lista, vacio }: { titulo: string; color: 'exito' | 'primario'; lista: EstadoConductor[]; vacio: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-etiqueta">
        <span aria-hidden="true" className={cn('size-2.5 rounded-full', color === 'exito' ? 'bg-exito' : 'bg-primario')} />
        {titulo}
        <span className="cifras rounded-full bg-segmento px-2 text-xs font-semibold text-etiqueta">{lista.length}</span>
      </h3>
      {lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-borde px-3 py-2.5 text-sm text-texto-2">{vacio}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-xl border border-borde bg-fondo/60 px-3 py-2">
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-white',
                  c.atrasado ? 'bg-peligro' : color === 'exito' ? 'bg-exito' : 'bg-primario',
                )}
              >
                {iniciales(c.nombre)}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-sm font-semibold">{c.nombre}</span>
                <span className={cn('truncate text-xs font-medium', c.atrasado ? 'text-peligro' : 'text-texto-2')}>{c.texto}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** "¿Quién me queda disponible?": conductores activos separados en libres y en viaje (solo para hoy). */
export function FranjaConductores({
  conductores,
  viajes,
  ahora,
}: {
  conductores: readonly Usuario[]
  viajes: readonly ViajeDetallado[]
  ahora: Date
}) {
  const activos = conductores.filter((c) => c.activo)
  if (activos.length === 0) return null
  const { libres, enViaje } = agrupar(activos, viajes, ahora)
  return (
    <section aria-labelledby="titulo-conductores-ahora" className="rounded-tarjeta bg-superficie p-4 shadow-tarjeta sm:p-5">
      <h2 id="titulo-conductores-ahora" className="mb-3 text-base font-semibold">
        Conductores ahora
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Grupo titulo="Libres" color="exito" lista={libres} vacio="Nadie libre en este momento" />
        <Grupo titulo="En viaje" color="primario" lista={enViaje} vacio="Nadie en viaje en este momento" />
      </div>
    </section>
  )
}
