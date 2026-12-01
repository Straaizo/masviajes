import { Lock, LockOpen } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { BloqueLiquidacion, BotonExcel, construirLibroLiquidacion, InsigniaLiquidacion, nombreArchivoLiquidacion, TablaViajesLiquidacion } from '@/componentes/liquidacion'
import { ListaViajesMes } from '@/componentes/liquidacion/ListaViajesMes'
import { Aviso, BarraAccionFija, Boton, EncabezadoPagina, Modal, notificar } from '@/componentes/ui'
import { useLiquidacion, type LiquidacionEnVivo } from '@/datos/consultas'
import { cerrarLiquidacion, ErrorNegocio, reabrirLiquidacion } from '@/datos/repositorio'
import { formatearCLP } from '@/lib/formato'
import { nombrePeriodo, parsearPeriodo } from '@/lib/periodo'

const fechaHora = (iso: string) => {
  const f = new Date(iso)
  return `${String(f.getDate()).padStart(2, '0')}-${String(f.getMonth() + 1).padStart(2, '0')}-${f.getFullYear()}`
}

/** C7 · Detalle de liquidación: bloque idéntico a la planilla, viajes del mes, exportar, cerrar y reabrir. */
export function DetalleLiquidacion() {
  const { conductorId, periodo } = useParams()
  const valido = parsearPeriodo(periodo) !== null
  const liq = useLiquidacion(conductorId, valido ? periodo : undefined)

  if (!valido || liq === null)
    return (
      <div className="flex flex-col gap-6">
        <EncabezadoPagina titulo="Liquidación" volverA="/admin/liquidaciones" />
        <Aviso tono="peligro">No encontramos esta liquidación.</Aviso>
      </div>
    )
  if (liq === undefined)
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <EncabezadoPagina titulo="Liquidación" volverA="/admin/liquidaciones" />
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="h-96 rounded-tarjeta bg-segmento motion-safe:animate-pulse xl:col-span-5" />
          <div className="h-96 rounded-tarjeta bg-segmento motion-safe:animate-pulse xl:col-span-7" />
        </div>
      </div>
    )
  return <Contenido liq={liq} />
}

function Contenido({ liq }: { liq: LiquidacionEnVivo }) {
  const [confirmar, setConfirmar] = useState<'cerrar' | 'reabrir' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nombre = liq.conductor?.nombre ?? 'Conductor'
  const mesAnio = nombrePeriodo(liq.periodo)
  const mes = mesAnio.split(' ')[0]?.toLowerCase() ?? ''
  const cerrada = liq.estado === 'cerrada'
  const r = liq.resumen
  const vacia = r.cantidad_viajes === 0 && r.cargas.length === 0
  const cambio = !cerrada && liq.registro && liq.registro.cerrada_at === null && liq.registro.pendiente !== r.pendiente ? liq.registro.pendiente : null

  async function ejecutar() {
    if (!confirmar) return
    setOcupado(true)
    setError(null)
    try {
      if (confirmar === 'cerrar') {
        const l = await cerrarLiquidacion(liq.conductor_id, liq.periodo)
        notificar({ texto: `Liquidación cerrada · Saldo del mes ${formatearCLP(l.pendiente)}` })
      } else {
        await reabrirLiquidacion(liq.conductor_id, liq.periodo)
        notificar({ texto: 'Liquidación reabierta · se recalcula con los datos actuales' })
      }
      setConfirmar(null)
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos guardar. Intenta de nuevo.')
      setConfirmar(null)
    } finally {
      setOcupado(false)
    }
  }

  const exportar = (corto: boolean) => (
    <BotonExcel
      variante={cerrada ? 'primario' : 'secundario'}
      nombreArchivo={nombreArchivoLiquidacion(nombre, liq.periodo)}
      generar={() => construirLibroLiquidacion({ conductor: nombre, periodo: liq.periodo, viajes: liq.viajes, resumen: r })}
      deshabilitado={vacia}
      anchoCompleto
      etiqueta={corto ? 'Excel' : undefined}
      className="lg:w-auto"
    />
  )
  const accionEstado = cerrada ? (
    <Boton variante="secundario" tamano="normal" anchoCompleto className="lg:w-auto" icono={<LockOpen aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setConfirmar('reabrir')}>
      Reabrir
    </Boton>
  ) : (
    <Boton tamano="normal" anchoCompleto className="lg:w-auto" disabled={vacia} icono={<Lock aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setConfirmar('cerrar')}>
      Cerrar liquidación
    </Boton>
  )

  return (
    <div className="flex flex-col gap-6 pb-[calc(var(--spacing-barra)+24px)] lg:pb-0">
      <EncabezadoPagina
        titulo={nombre}
        volverA={`/admin/liquidaciones?mes=${liq.periodo}`}
        subtitulo={
          <span className="mt-1 inline-flex flex-wrap items-center gap-2">
            <span className="font-medium text-texto">Liquidación de {mesAnio.toLowerCase()}</span>
            <InsigniaLiquidacion estado={liq.estado} />
            {cerrada && liq.registro?.cerrada_at ? `Cerrada el ${fechaHora(liq.registro.cerrada_at)}` : 'Se actualiza con cada viaje'}
          </span>
        }
        acciones={
          <div className="hidden gap-2 lg:flex">
            {accionEstado}
            {exportar(false)}
          </div>
        }
      />
      {error && <Aviso tono="peligro">{error}</Aviso>}
      {cambio !== null && (
        <Aviso tono="info">
          El saldo del mes cambió de {formatearCLP(cambio)} a {formatearCLP(r.pendiente)} desde el cierre.
        </Aviso>
      )}
      {!cerrada && liq.viajes_sin_completar > 0 && (
        <Aviso tono="alerta">
          {liq.viajes_sin_completar === 1 ? 'Hay 1 viaje' : `Hay ${liq.viajes_sin_completar} viajes`} de {mes} sin completar. Complétalos antes de cerrar.{' '}
          <Link to={`/admin/viajes?mes=${liq.periodo}&estado=programado`} className="font-semibold underline">
            {liq.viajes_sin_completar === 1 ? 'Ver el viaje' : `Ver los ${liq.viajes_sin_completar} viajes`}
          </Link>
        </Aviso>
      )}
      {cerrada && <Aviso tono="exito">Liquidación cerrada: los montos ya no cambian y los viajes y cargas de {mes} no se pueden editar hasta que la reabras.</Aviso>}
      {vacia ? (
        <Aviso tono="info">
          {nombre} no tiene viajes en {mesAnio.toLowerCase()}.
        </Aviso>
      ) : (
        <div className="grid gap-6 xl:grid-cols-12 xl:items-start">
          <BloqueLiquidacion
            className="xl:sticky xl:top-24 xl:col-span-5"
            resumen={r}
            conductor={nombre}
            periodo={liq.periodo}
            estado={liq.estado}
            cerradaEl={liq.registro?.cerrada_at ? fechaHora(liq.registro.cerrada_at) : undefined}
            enlaceCarga={(id) => `/admin/combustible?mes=${liq.periodo}&carga=${id}`}
          />
          <section aria-labelledby="titulo-viajes-mes" className="flex min-w-0 flex-col gap-3 xl:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 id="titulo-viajes-mes" className="text-lg font-bold">
                Viajes del mes ({liq.viajes.length})
              </h2>
              <p className="text-sm text-texto-2 max-md:hidden">El detalle completo de cada viaje va en el Excel</p>
            </div>
            <div className="max-md:hidden">
              <TablaViajesLiquidacion viajes={liq.viajes} tituloAccesible={`Viajes de ${mesAnio} de ${nombre}`} />
            </div>
            <div className="md:hidden">
              <ListaViajesMes viajes={liq.viajes} />
            </div>
          </section>
        </div>
      )}

      {/* Secundario a la izquierda (angosto) y principal a la derecha (ancho) */}
      <BarraAccionFija className="lg:hidden">
        {cerrada ? accionEstado : exportar(true)}
        {cerrada ? exportar(false) : accionEstado}
      </BarraAccionFija>

      <Modal
        abierto={confirmar !== null}
        alCerrar={() => setConfirmar(null)}
        tamano="confirmacion"
        titulo={confirmar === 'cerrar' ? `¿Cerrar la liquidación de ${mes}?` : '¿Reabrir la liquidación?'}
        descripcion={
          confirmar === 'cerrar'
            ? `${liq.viajes_sin_completar > 0 ? `Ojo: ${liq.viajes_sin_completar === 1 ? 'hay 1 viaje' : `hay ${liq.viajes_sin_completar} viajes`} sin completar que no se van a contar. ` : ''}Los montos ya no cambiarán y los viajes y cargas de ${mes} no se podrán editar hasta que la reabras.`
            : 'Se volverá a calcular con los datos actuales.'
        }
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" onClick={() => setConfirmar(null)}>
              Cancelar
            </Boton>
            <Boton tamano="normal" cargando={ocupado} onClick={() => void ejecutar()}>
              {confirmar === 'cerrar' ? 'Cerrar liquidación' : 'Reabrir'}
            </Boton>
          </>
        }
      />
    </div>
  )
}
