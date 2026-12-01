import { CalendarX, Search } from 'lucide-react'
import { useTextoDiferido } from '@/hooks/useTextoDiferido'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { SelectFiltro } from '@/componentes/comunes/SelectFiltro'
import { Boton, ChipPatente, EncabezadoPagina, EstadoVacio, CampoTexto, SelectorMes } from '@/componentes/ui'
import { InsigniaViaje, RutaViaje } from '@/componentes/viaje'
import { useConductores, useViajes, type ViajeDetallado } from '@/datos/consultas'
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl'
import { ETIQUETAS_ESTADO_VIAJE } from '@/lib/etiquetas'
import { formatearFecha } from '@/lib/formato'
import { horaReferencia } from '@/lib/pagos'
import { desplazarFechaIso, fechaDesdeIso, hoyIso, parsearPeriodo, periodoActual, periodoDe } from '@/lib/periodo'
import { empresaCorta } from '@/lib/texto'
import type { EstadoViaje } from '@/tipos/modelo'

const CLAVES = ['mes', 'q', 'estado', 'conductor'] as const
/** Días que se muestran de una vez (el mes con agenda completa tiene más de 100 viajes) */
const DIAS_POR_PAGINA = 7
const ESTADOS: readonly EstadoViaje[] = ['programado', 'en_curso', 'completado', 'cancelado']

/** Viajes del despachador (spec UX §2.2): lista simple filtrable por mes, sin montos ni pagos. */
export function ViajesDespacho() {
  const { valores, cambiar } = useFiltrosUrl(CLAVES)
  const [buscado, setBuscado] = useTextoDiferido(valores.q, (q) => cambiar({ q }))
  const maximo = periodoDe(desplazarFechaIso(hoyIso(), 1))
  const periodo = parsearPeriodo(valores.mes) ? valores.mes : periodoActual()
  const estado = ESTADOS.find((e) => e === valores.estado)
  const conductores = useConductores(false)
  const viajes = useViajes({
    periodo,
    busqueda: valores.q || undefined,
    estado,
    conductorId: valores.conductor || undefined,
    orden: 'desc',
  })

  const hoy = hoyIso()
  const [diasVisibles, setDiasVisibles] = useState(DIAS_POR_PAGINA)
  // Primero hoy y los próximos días (en orden), después los días pasados (del más reciente al más antiguo)
  const porDia = useMemo(() => {
    const grupos = new Map<string, ViajeDetallado[]>()
    for (const v of viajes ?? []) grupos.set(v.fecha, [...(grupos.get(v.fecha) ?? []), v])
    // Dentro del día, en orden de hora (como se opera)
    const dias = [...grupos.entries()].map(([f, l]) => [f, [...l].reverse()] as [string, ViajeDetallado[]])
    const proximos = dias.filter(([f]) => f >= hoy).sort(([a], [b]) => a.localeCompare(b))
    const pasados = dias.filter(([f]) => f < hoy).sort(([a], [b]) => b.localeCompare(a))
    return [...proximos, ...pasados]
  }, [viajes, hoy])

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina
        titulo="Viajes"
        subtitulo={viajes ? `${viajes.length} ${viajes.length === 1 ? 'viaje' : 'viajes'}` : undefined}
      />

      <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(280px,300px)_minmax(0,1fr)_minmax(0,200px)_minmax(0,220px)]">
        <SelectorMes
          valor={periodo}
          maximo={maximo}
          alCambiar={(m) => cambiar({ mes: m === periodoActual() ? '' : m })}
          className="col-span-2 lg:col-span-1"
        />
        <CampoTexto
          etiqueta="Buscar"
          ocultarEtiqueta
          type="search"
          placeholder="Código, pasajero, origen o destino"
          prefijo={<Search aria-hidden="true" size={18} strokeWidth={2} />}
          value={buscado}
          onChange={(e) => setBuscado(e.target.value)}
          className="col-span-2 lg:col-span-1"
        />
        <SelectFiltro
          etiqueta="Estado"
          valor={estado ?? ''}
          alCambiar={(e) => cambiar({ estado: e })}
          opciones={ESTADOS.map((e) => ({ valor: e, etiqueta: ETIQUETAS_ESTADO_VIAJE[e] }))}
        />
        <SelectFiltro
          etiqueta="Conductor"
          valor={valores.conductor}
          alCambiar={(c) => cambiar({ conductor: c })}
          opciones={(conductores ?? []).map((c) => ({ valor: c.id, etiqueta: c.nombre }))}
        />
      </div>

      {viajes === undefined ? (
        <div aria-hidden="true" className="h-64 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
      ) : viajes.length === 0 ? (
        <EstadoVacio
          icono={CalendarX}
          concepto="tiempo"
          titulo="Ningún viaje coincide"
          descripcion="Prueba con otro mes o quita los filtros."
        />
      ) : (
        <div className="flex flex-col gap-5">
          {porDia.slice(0, diasVisibles).map(([fecha, lista]) => (
            <section key={fecha} aria-labelledby={`dia-${fecha}`} className="flex flex-col gap-2">
              <h2 id={`dia-${fecha}`} className="text-sm font-semibold text-etiqueta">
                {formatearFecha(fechaDesdeIso(fecha))}
              </h2>
              <ul className="divide-y divide-borde overflow-hidden rounded-tarjeta bg-superficie shadow-tarjeta">
                {lista.map((v) => (
                  <li key={v.id}>
                    <FilaViaje viaje={v} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {porDia.length > diasVisibles && (
            <Boton variante="secundario" className="self-center" onClick={() => setDiasVisibles((n) => n + DIAS_POR_PAGINA)}>
              Ver más días ({porDia.length - diasVisibles} restantes)
            </Boton>
          )}
        </div>
      )}
    </div>
  )
}

function FilaViaje({ viaje }: { viaje: ViajeDetallado }) {
  return (
    <Link
      to={`/despacho/viaje/${viaje.id}`}
      className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-3 gap-y-1 px-4 py-3 hover:bg-fondo sm:grid-cols-[56px_minmax(0,1fr)_auto]"
    >
      <span className="cifras pt-0.5 font-bold text-primario">{horaReferencia(viaje) || '—'}</span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="truncate font-semibold">
          {viaje.nombre_pasajero || 'Pasajero sin nombre'}
          <span className="font-normal text-texto-2"> · {viaje.codigo}</span>
        </p>
        <RutaViaje origen={viaje.origen} destino={viaje.destino} compacta className="text-texto-2" />
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-texto-2">
          {viaje.vehiculo && <ChipPatente patente={viaje.vehiculo.patente} compacto />}
          <span className="min-w-0 truncate text-texto">{viaje.conductor?.nombre ?? 'Sin conductor'}</span>
          <span aria-hidden="true">·</span>
          <span className="min-w-0 truncate">{empresaCorta(viaje.empresa?.nombre)}</span>
        </p>
      </div>
      <InsigniaViaje estado={viaje.estado} className="col-start-2 self-start justify-self-start sm:col-start-3 sm:row-start-1 sm:self-center" />
    </Link>
  )
}
