import { CircleCheck, Clock, Gauge, HandCoins, Pencil, Route, Ticket, Unlink } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { BotonVerFoto } from '@/componentes/comunes/piezas'
import { MiniDato, nombreEmpresa } from '@/componentes/conductor'
import {
  Aviso,
  BarraAccionFija,
  Boton,
  BotonEnlace,
  ChipPatente,
  EncabezadoPagina,
  EstadoVacio,
  IconoFila,
  Modal,
  notificar,
  Tarjeta,
} from '@/componentes/ui'
import {
  calcularCobroDeViaje,
  eventosDeViaje,
  FormularioCompletarViaje,
  InsigniaPagoViaje,
  InsigniaViaje,
  LineaTiempoViaje,
  minutosDeViaje,
  RutaViaje,
  TarjetaCalculoViaje,
} from '@/componentes/viaje'
import { useConfiguracion, useLiquidacion, useViaje, type ViajeDetallado } from '@/datos/consultas'
import { completarViaje, desasociarViajeDePago, ErrorNegocio, type DatosCompletarViaje } from '@/datos/repositorio'
import { ETIQUETAS_MEDIO_PAGO } from '@/lib/etiquetas'
import { formatearCLP, formatearFecha, formatearHora, formatearKm } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso, nombrePeriodo, periodoDe } from '@/lib/periodo'
import { CONSULTA_MD, useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { kmCorregidos, NOMBRE_FUENTE } from '@/lib/rutas'

/** C3 · Detalle de viaje (admin) y edición con recálculo (/admin/viajes/:id/editar). */
export function DetalleViaje() {
  const { id } = useParams()
  const { pathname } = useLocation()
  const editar = pathname.endsWith('/editar')
  const viaje = useViaje(id)

  if (viaje === undefined)
    return (
      <div aria-busy="true" aria-label="Cargando viaje" className="flex flex-col gap-4">
        <div className="h-14 w-1/2 rounded-input bg-segmento motion-safe:animate-pulse" />
        <div className="h-80 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
      </div>
    )
  if (viaje === null)
    return (
      <EstadoVacio
        icono={Route}
        titulo="No encontramos este viaje"
        descripcion="Puede que se haya eliminado o que el enlace no sea correcto."
        accion={<BotonEnlace a="/admin/viajes">Volver a Viajes</BotonEnlace>}
      />
    )
  return editar ? <Edicion viaje={viaje} /> : <Detalle viaje={viaje} />
}

/** Mensaje de bloqueo si el viaje pertenece a una liquidación cerrada. */
function useBloqueoLiquidacion(viaje: ViajeDetallado): string | undefined {
  const periodo = periodoDe(viaje.fecha)
  const liquidacion = useLiquidacion(viaje.conductor_id, periodo)
  if (liquidacion?.estado !== 'cerrada') return undefined
  const mes = nombrePeriodo(periodo).split(' ')[0]?.toLowerCase()
  return `Este viaje está en la liquidación cerrada de ${mes}. Reábrela para editarlo.`
}

function Detalle({ viaje }: { viaje: ViajeDetallado }) {
  // En móvil las acciones van en la barra inferior: el encabezado no deja hueco
  const esEscritorio = useMediaQuery(CONSULTA_MD)
  const config = useConfiguracion()
  const bloqueo = useBloqueoLiquidacion(viaje)
  const [quitar, setQuitar] = useState<string | null>(null)
  const [quitando, setQuitando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const completado = viaje.estado === 'completado'
  const minutos = minutosDeViaje(viaje)
  const calculo = config && completado ? calcularCobroDeViaje(viaje, viaje.tarifa, config) : null
  const pasajeros = `${viaje.pasajeros} ${viaje.pasajeros === 1 ? 'pasajero' : 'pasajeros'}`
  const editable = viaje.estado !== 'cancelado' && !bloqueo
  const textoEditar = completado ? 'Editar' : 'Completar viaje'
  const pagoPendiente = completado && viaje.estado_pago === 'pendiente'

  async function confirmarQuitar() {
    if (!quitar) return
    setQuitando(true)
    setError(null)
    try {
      await desasociarViajeDePago(quitar, viaje.id)
      notificar({ texto: 'Pago quitado. El viaje volvió a quedar pendiente.' })
      setQuitar(null)
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos quitar el pago. Intenta de nuevo.')
    } finally {
      setQuitando(false)
    }
  }

  const botonEditar = editable ? (
    <BotonEnlace a={`/admin/viajes/${viaje.id}/editar`} variante="secundario" tamano="normal" icono={<Pencil aria-hidden="true" size={18} strokeWidth={2} />}>
      {textoEditar}
    </BotonEnlace>
  ) : null
  const botonPago = pagoPendiente ? (
    <BotonEnlace a={`/admin/pagos/nuevo?viaje=${viaje.id}`} tamano="normal" icono={<HandCoins aria-hidden="true" size={18} strokeWidth={2} />}>
      Registrar pago
    </BotonEnlace>
  ) : null

  return (
    <div className="flex flex-col gap-6 max-md:pb-[calc(var(--spacing-barra)+24px)]">
      <EncabezadoPagina
        titulo={viaje.codigo}
        subtitulo={formatearFecha(fechaDesdeIso(viaje.fecha))}
        volverA="/admin/viajes"
        acciones={
          esEscritorio && (botonEditar || botonPago) ? (
            <>
              {botonEditar}
              {botonPago}
            </>
          ) : undefined
        }
      />
      <div className="-mt-3 flex flex-wrap gap-2">
        <InsigniaViaje estado={viaje.estado} />
        <InsigniaPagoViaje viaje={viaje} />
        {viaje.origen_registro === 'conductor' && <span className="rounded-full bg-segmento px-2.5 py-1 text-xs font-semibold text-etiqueta">Sin despacho</span>}
      </div>

      {bloqueo && <Aviso tono="alerta">{bloqueo}</Aviso>}
      {viaje.estado === 'cancelado' && (
        <Aviso tono="peligro" titulo="Viaje cancelado">
          {viaje.motivo_cancelacion ? `Motivo: ${viaje.motivo_cancelacion}` : 'Sin motivo registrado.'}
        </Aviso>
      )}
      {error && <Aviso tono="peligro">{error}</Aviso>}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          <Tarjeta className="flex flex-col gap-4 p-5">
            <div>
              <p className="text-base font-semibold">{viaje.nombre_pasajero}</p>
              <p className="text-sm text-texto-2">
                {viaje.telefono_pasajero ? <span className="cifras">{viaje.telefono_pasajero}</span> : 'Sin teléfono'} · {pasajeros}
              </p>
            </div>
            <RutaViaje
              origen={viaje.origen}
              destino={viaje.destino}
              horaInicio={viaje.inicio_at ? formatearHora(viaje.inicio_at) : (viaje.hora_programada ?? undefined)}
              horaFin={viaje.fin_at ? formatearHora(viaje.fin_at) : undefined}
            />
          </Tarjeta>

          {completado && (
            <dl className="grid grid-cols-3 gap-3">
              <MiniDato icono={Gauge} concepto="km" etiqueta="Distancia" valor={viaje.km !== null ? formatearKm(viaje.km) : '—'} />
              <MiniDato icono={Clock} concepto="tiempo" etiqueta="Minutos" valor={minutos !== null ? `${minutos} min` : '—'} />
              <MiniDato icono={Ticket} concepto="tag" etiqueta="Peaje" valor={formatearCLP(viaje.peaje)} />
            </dl>
          )}
          {completado && viaje.km_estimado != null && (
            <p className={cn('-mt-3 text-sm', kmCorregidos(viaje.km, viaje.km_estimado) ? 'font-medium text-alerta' : 'text-texto-2')}>
              {kmCorregidos(viaje.km, viaje.km_estimado)
                ? `Km corregidos a mano · la ruta estimada era de ${formatearKm(viaje.km_estimado)}`
                : 'Km según la ruta estimada'}
              {viaje.fuente_ruta && ` (${NOMBRE_FUENTE[viaje.fuente_ruta]})`}
            </p>
          )}

          <Tarjeta className="p-5">
            <h2 className="mb-3 text-lg font-bold">Datos del viaje</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
              <dt className="text-texto-2">Conductor</dt>
              <dd className="font-medium">{viaje.conductor?.nombre ?? '—'}</dd>
              <dt className="text-texto-2">Vehículo</dt>
              <dd>{viaje.vehiculo ? <ChipPatente patente={viaje.vehiculo.patente} /> : '—'}</dd>
              <dt className="text-texto-2">Empresa</dt>
              <dd className="min-w-0 font-medium">{nombreEmpresa(viaje.empresa)}</dd>
              <dt className="text-texto-2">Tarifa</dt>
              <dd className="font-medium">{viaje.tarifa?.nombre ?? 'Cobro manual'}</dd>
              {completado && (
                <>
                  <dt className="text-texto-2">Medio de pago</dt>
                  <dd className="font-medium">{ETIQUETAS_MEDIO_PAGO[viaje.medio_pago]}</dd>
                  <dt className="text-texto-2">Estacionamiento</dt>
                  <dd className="cifras font-medium">{formatearCLP(viaje.estacionamiento)}</dd>
                  <dt className="text-texto-2">Comentario</dt>
                  <dd className="min-w-0">{viaje.comentario || '—'}</dd>
                </>
              )}
              {viaje.notas_despacho && (
                <>
                  <dt className="text-texto-2">Nota de despacho</dt>
                  <dd className="min-w-0">{viaje.notas_despacho}</dd>
                </>
              )}
            </dl>
          </Tarjeta>

          <Tarjeta className="p-5">
            <h2 className="mb-4 text-lg font-bold">Historial</h2>
            <LineaTiempoViaje eventos={eventosDeViaje(viaje, viaje.pagos)} />
          </Tarjeta>
        </div>

        {/* En móvil el dinero va primero; en escritorio queda en la columna derecha fija */}
        <div className="order-first flex min-w-0 flex-col gap-4 lg:order-none lg:sticky lg:top-24 lg:col-span-5">
          {calculo && (
            <TarjetaCalculoViaje
              modo="lectura"
              rol="admin"
              calculo={calculo}
              tarifa={viaje.tarifa ?? null}
              km={viaje.km}
              minutos={minutos}
              nombrePasajero={viaje.nombre_pasajero}
            />
          )}
          {completado && (
            <Tarjeta className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Pago</h2>
                <InsigniaPagoViaje viaje={viaje} />
              </div>
              {viaje.pagos.length === 0 ? (
                <p className="text-sm text-texto-2">
                  {viaje.medio_pago === 'efectivo' ? 'Pagado en efectivo al conductor.' : 'Sin pagos registrados aún.'}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-borde">
                  {viaje.pagos.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <IconoFila icono={CircleCheck} concepto="exito" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          <span className="cifras">{formatearCLP(p.monto)}</span> · {fechaCorta(fechaDesdeIso(p.fecha))}
                        </p>
                        <p className="text-sm text-texto-2">
                          {p.viaje_ids.length > 1 ? `Cubre ${p.viaje_ids.length} viajes · este viaje ` : 'Este viaje '}
                          <span className="cifras font-semibold text-texto">{formatearCLP(viaje.pago_movil ?? 0)}</span>
                        </p>
                        {(p.origen || p.numero_operacion) && (
                          <p className="truncate text-sm text-texto-2">
                            {p.origen}
                            {p.origen && p.numero_operacion && ' · '}
                            {p.numero_operacion && (
                              <>
                                N.º op. <span className="cifras">{p.numero_operacion}</span>
                              </>
                            )}
                          </p>
                        )}
                      </div>
                      <div className="flex w-full flex-wrap gap-2 pl-[52px]">
                        {p.comprobante_local && <BotonVerFoto fotoId={p.comprobante_local} etiqueta="Ver" titulo="Comprobante de pago" />}
                        <Boton
                          variante="peligro"
                          tamano="normal"
                          icono={<Unlink aria-hidden="true" size={18} strokeWidth={2} />}
                          disabled={!!bloqueo}
                          onClick={() => setQuitar(p.id)}
                        >
                          Quitar pago
                        </Boton>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {botonPago && <div className="hidden md:block">{botonPago}</div>}
            </Tarjeta>
          )}
        </div>
      </div>

      {(botonEditar || botonPago) && (
        <BarraAccionFija className="md:hidden">
          {botonEditar && (
            <BotonEnlace a={`/admin/viajes/${viaje.id}/editar`} variante="secundario" anchoCompleto>
              {textoEditar}
            </BotonEnlace>
          )}
          {botonPago && (
            <BotonEnlace a={`/admin/pagos/nuevo?viaje=${viaje.id}`} anchoCompleto>
              Registrar pago
            </BotonEnlace>
          )}
        </BarraAccionFija>
      )}

      <Modal
        abierto={quitar !== null}
        alCerrar={() => setQuitar(null)}
        titulo="¿Quitar la asociación con este pago?"
        descripcion="El viaje volverá a quedar pendiente."
        tamano="confirmacion"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setQuitar(null)}>
              Cancelar
            </Boton>
            <Boton variante="peligro-solido" cargando={quitando} onClick={() => void confirmarQuitar()}>
              Quitar
            </Boton>
          </>
        }
      />
    </div>
  )
}

function Edicion({ viaje }: { viaje: ViajeDetallado }) {
  const navegar = useNavigate()
  const bloqueo = useBloqueoLiquidacion(viaje)
  const [sucio, setSucio] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const alCambiarSucio = useCallback((s: boolean) => setSucio(s), [])
  const detalle = `/admin/viajes/${viaje.id}`

  async function guardar(datos: DatosCompletarViaje) {
    const resultado = await completarViaje(viaje.id, datos)
    notificar({ texto: `Viaje actualizado · Total ${formatearCLP(resultado.pago_movil ?? 0)}` })
    navegar(detalle)
  }

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo={viaje.estado === 'completado' ? `Editar ${viaje.codigo}` : `Completar ${viaje.codigo}`}
        subtitulo={`${formatearFecha(fechaDesdeIso(viaje.fecha))} · ${viaje.conductor?.nombre ?? ''}`}
        volverA={() => (sucio ? setConfirmarSalida(true) : navegar(detalle))}
      />
      {viaje.estado === 'cancelado' ? (
        <Aviso tono="peligro">Este viaje está cancelado; no se puede editar.</Aviso>
      ) : (
        <FormularioCompletarViaje modo="editar_admin" viaje={viaje} alGuardar={guardar} alCambiarSucio={alCambiarSucio} bloqueado={bloqueo} />
      )}
      <Modal
        abierto={confirmarSalida}
        alCerrar={() => setConfirmarSalida(false)}
        titulo="¿Salir sin guardar?"
        descripcion="Se perderán los datos ingresados."
        tamano="confirmacion"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setConfirmarSalida(false)}>
              Seguir aquí
            </Boton>
            <Boton variante="peligro-solido" onClick={() => navegar(detalle)}>
              Salir
            </Boton>
          </>
        }
      />
    </div>
  )
}
