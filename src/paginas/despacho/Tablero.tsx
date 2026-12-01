import { CalendarPlus, ChevronRight, Plus, SlidersHorizontal } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { SelectFiltro } from '@/componentes/comunes/SelectFiltro'
import { agruparTablero } from '@/componentes/despacho/despacho'
import { ModalCancelarViaje } from '@/componentes/despacho/ModalCancelarViaje'
import { TableroDespacho } from '@/componentes/despacho/TableroDespacho'
import type { AccionDespacho } from '@/componentes/despacho/TarjetaDespacho'
import { Boton, BotonEnlace, EncabezadoPagina, EstadoVacio, HojaInferior, SelectorDia, clasesEnlaceAccion } from '@/componentes/ui'
import { InsigniaViaje, RutaViaje } from '@/componentes/viaje'
import { FranjaConductores } from '@/componentes/despacho/FranjaConductores'
import { useConductores, useVehiculos, useViajesDelDia, type ViajeDetallado } from '@/datos/consultas'
import { useAhora } from '@/hooks/useAhora'
import { useBaseDespacho } from '@/hooks/useBaseDespacho'
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl'
import { ETIQUETAS_ESTADO_VIAJE } from '@/lib/etiquetas'
import { formatearFecha, formatearPatente } from '@/lib/formato'
import { desplazarFechaIso, fechaDesdeIso, hoyIso, parsearFechaIso } from '@/lib/periodo'

const CLAVES_FILTRO = ['fecha', 'conductor', 'vehiculo'] as const
const DESTELLO_MS = 600

/** Despacho del día (spec UX B1): /despacho y /admin/despacho. */
export function Tablero() {
  const base = useBaseDespacho()
  const navegar = useNavigate()
  const ahora = useAhora(1000)
  const hoy = hoyIso(ahora)
  const { valores, cambiar } = useFiltrosUrl(CLAVES_FILTRO)
  const fecha = parsearFechaIso(valores.fecha) ? valores.fecha : hoy
  const conductores = useConductores(false)
  const vehiculos = useVehiculos()
  const delDia = useViajesDelDia(fecha)
  const manana = desplazarFechaIso(fecha, 1)
  const delSiguiente = useViajesDelDia(manana)
  const [aCancelar, setACancelar] = useState<ViajeDetallado | null>(null)
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false)

  const filtrados = useMemo(
    () =>
      delDia?.filter(
        (v) => (!valores.conductor || v.conductor_id === valores.conductor) && (!valores.vehiculo || v.vehiculo_id === valores.vehiculo),
      ),
    [delDia, valores.conductor, valores.vehiculo],
  )
  const grupos = useMemo(() => agruparTablero(filtrados ?? []), [filtrados])
  const { anuncio, destacados } = useCambiosDeEstado(delDia)
  const programadosSiguiente = delSiguiente?.filter((v) => v.estado === 'programado').length ?? 0

  function alAccion(accion: AccionDespacho, viaje: ViajeDetallado) {
    if (accion === 'ver') navegar(`${base}/viaje/${viaje.id}`)
    else if (accion === 'editar') navegar(`${base}/nuevo?editar=${viaje.id}`)
    else if (accion === 'duplicar') navegar(`${base}/nuevo?duplicar=${viaje.id}`)
    else setACancelar(viaje)
  }

  const filtrosActivos = (valores.conductor ? 1 : 0) + (valores.vehiculo ? 1 : 0)
  const filtros = (
    <>
      <SelectFiltro
        etiqueta="Conductor"
        valor={valores.conductor}
        alCambiar={(v) => cambiar({ conductor: v })}
        opciones={(conductores ?? []).map((c) => ({ valor: c.id, etiqueta: c.nombre }))}
      />
      <SelectFiltro
        etiqueta="Vehículo"
        valor={valores.vehiculo}
        alCambiar={(v) => cambiar({ vehiculo: v })}
        opciones={(vehiculos ?? []).map((v) => ({ valor: v.id, etiqueta: `${formatearPatente(v.patente)} · ${v.marca} ${v.modelo}` }))}
      />
    </>
  )

  const vacioDia = filtrados !== undefined && filtrados.filter((v) => v.estado !== 'cancelado').length === 0

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina
        titulo="Despacho"
        subtitulo={`${delDia?.filter((v) => v.estado !== 'cancelado').length ?? 0} viajes · ${formatearFecha(fechaDesdeIso(fecha))}`}
        acciones={
          base === '/admin/despacho' ? (
            <BotonEnlace
              a={`${base}/nuevo`}
              tamano="normal"
              icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />}
              className="max-md:w-full"
            >
              Nuevo viaje
            </BotonEnlace>
          ) : undefined
        }
      />

      {fecha === hoy && conductores && delDia && <FranjaConductores conductores={conductores} viajes={delDia} ahora={ahora} />}

      <div className="flex items-end gap-2 lg:grid lg:grid-cols-[minmax(0,420px)_minmax(0,240px)_minmax(0,240px)] lg:gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-sm font-medium text-etiqueta">Día</span>
          <SelectorDia valor={fecha} hoy={hoy} alCambiar={(f) => cambiar({ fecha: f === hoy ? '' : f })} />
        </div>
        <button
          type="button"
          onClick={() => setFiltrosAbiertos(true)}
          aria-label={filtrosActivos > 0 ? `Filtros, ${filtrosActivos} activos` : 'Filtros'}
          className="relative grid size-input shrink-0 place-items-center rounded-input border border-borde-input bg-superficie text-etiqueta hover:bg-fondo lg:hidden"
        >
          <SlidersHorizontal aria-hidden="true" size={20} strokeWidth={2} />
          {filtrosActivos > 0 && (
            <span
              aria-hidden="true"
              className="cifras absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-primario px-1 text-[11px] font-bold text-white"
            >
              {filtrosActivos}
            </span>
          )}
        </button>
        <div className="hidden lg:contents">{filtros}</div>
      </div>

      <HojaInferior
        abierto={filtrosAbiertos}
        alCerrar={() => setFiltrosAbiertos(false)}
        titulo="Filtros"
        acciones={
          <>
            <Boton variante="secundario" disabled={filtrosActivos === 0} onClick={() => cambiar({ conductor: '', vehiculo: '' })}>
              Limpiar filtros
            </Boton>
            <Boton onClick={() => setFiltrosAbiertos(false)}>Ver viajes</Boton>
          </>
        }
      >
        <div className="flex flex-col gap-4">{filtros}</div>
      </HojaInferior>

      <p aria-live="polite" className="sr-only">
        {anuncio}
      </p>

      {vacioDia ? (
        <EstadoVacio
          icono={CalendarPlus}
          concepto="tiempo"
          titulo="No hay viajes para este día"
          descripcion={valores.conductor || valores.vehiculo ? 'Prueba quitando los filtros.' : 'Crea el primero y llegará al teléfono del conductor.'}
          accion={
            <BotonEnlace a={`${base}/nuevo${fecha !== hoy ? `?fecha=${fecha}` : ''}`} icono={<Plus aria-hidden="true" size={20} strokeWidth={2} />}>
              Nuevo viaje
            </BotonEnlace>
          }
        />
      ) : (
        <TableroDespacho grupos={grupos} ahora={ahora} base={base} alAccion={alAccion} destacados={destacados} cargando={filtrados === undefined} />
      )}

      {grupos.cancelados.length > 0 && (
        <details className="group rounded-tarjeta bg-superficie shadow-tarjeta">
          <summary className="flex min-h-tactil cursor-pointer items-center gap-2 px-4 py-2 text-sm font-semibold text-texto">
            <ChevronRight aria-hidden="true" size={18} strokeWidth={2} className="transition-transform group-open:rotate-90" />
            Cancelados ({grupos.cancelados.length})
          </summary>
          <ul className="divide-y divide-borde border-t border-borde">
            {grupos.cancelados.map((v) => (
              <li key={v.id}>
                <Link to={`${base}/viaje/${v.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-fondo">
                  <span className="cifras font-semibold text-texto-2 line-through">{v.hora_programada ?? '—'}</span>
                  <span className="min-w-0 font-medium">{v.nombre_pasajero}</span>
                  <RutaViaje origen={v.origen} destino={v.destino} compacta className="text-texto-2" />
                  <InsigniaViaje estado="cancelado" className="ml-auto" />
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      {delSiguiente !== undefined && (
        <Link
          to={`${base}?fecha=${manana}`}
          className={clasesEnlaceAccion}
        >
          {manana === desplazarFechaIso(hoy, 1) ? 'Mañana' : formatearFecha(fechaDesdeIso(manana))}:{' '}
          <span className="cifras">{programadosSiguiente}</span> {programadosSiguiente === 1 ? 'programado' : 'programados'}
          <ChevronRight aria-hidden="true" size={16} strokeWidth={2} />
        </Link>
      )}

      <ModalCancelarViaje viaje={aCancelar} alCerrar={() => setACancelar(null)} />
    </div>
  )
}

/**
 * Detecta viajes que cambiaron de estado entre lecturas (liveQuery propaga entre pestañas):
 * anuncia "VJ-0142 pasó a En curso" y marca la tarjeta con un destello breve.
 */
function useCambiosDeEstado(viajes: readonly ViajeDetallado[] | undefined) {
  const previos = useRef<Map<string, string> | null>(null)
  const [anuncio, setAnuncio] = useState('')
  const [destacados, setDestacados] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    if (!viajes) return
    const actuales = new Map(viajes.map((v) => [v.id, v.estado]))
    const anterior = previos.current
    previos.current = actuales
    if (!anterior) return
    const cambiados = viajes.filter((v) => anterior.has(v.id) && anterior.get(v.id) !== v.estado)
    if (cambiados.length === 0) return
    const avisar = window.setTimeout(() => {
      setAnuncio(cambiados.map((v) => `${v.codigo} pasó a ${ETIQUETAS_ESTADO_VIAJE[v.estado]}`).join('. '))
      setDestacados(new Set(cambiados.map((v) => v.id)))
    }, 0)
    const limpiar = window.setTimeout(() => setDestacados(new Set()), DESTELLO_MS)
    return () => {
      window.clearTimeout(avisar)
      window.clearTimeout(limpiar)
    }
  }, [viajes])

  return { anuncio, destacados }
}
