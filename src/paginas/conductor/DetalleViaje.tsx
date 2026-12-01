import { Banknote, CircleCheck, Clock, Gauge, Pencil, Play, Route, Ticket, Upload } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { BotonVerFoto } from '@/componentes/comunes/piezas'
import {
  BotonLlamar,
  MiniDato,
  nombreEmpresa,
  puedeEditarViaje,
  sufijoSinConexion,
} from '@/componentes/conductor'
import {
  Aviso,
  BarraAccionFija,
  Boton,
  BotonEnlace,
  ChipPatente,
  EncabezadoPagina,
  EstadoVacio,
  IconoFila,
  MenuAcciones,
  Modal,
  notificar,
  Tarjeta,
} from '@/componentes/ui'
import {
  calcularCobroDeViaje,
  InsigniaPagoViaje,
  InsigniaViaje,
  minutosDeViaje,
  RutaViaje,
  TarjetaCalculoViaje,
} from '@/componentes/viaje'
import { useConfiguracion, usePeriodoCerrado, useUsuario, useViaje, useViajeEnCurso, type ViajeDetallado } from '@/datos/consultas'
import { ErrorNegocio, iniciarViaje, marcarPagadoEnEfectivo } from '@/datos/repositorio'
import { formatearCLP, formatearFecha, formatearHora, formatearKm } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso } from '@/lib/periodo'
import { useSesion } from '@/stores/sesion'

/** A6 · Detalle de viaje del conductor. */
export function DetalleViaje() {
  const { id } = useParams()
  const viaje = useViaje(id)
  if (viaje === undefined)
    return (
      <div aria-busy="true" aria-label="Cargando viaje" className="flex flex-col gap-4">
        <div className="h-14 w-1/2 rounded-input bg-segmento motion-safe:animate-pulse" />
        <div className="h-64 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
      </div>
    )
  if (viaje === null)
    return (
      <EstadoVacio
        icono={Route}
        titulo="No encontramos este viaje"
        descripcion="Puede que se haya eliminado o que el enlace no sea correcto."
        accion={<BotonEnlace a="/app/viajes">Ir a Mis viajes</BotonEnlace>}
      />
    )
  return <Contenido viaje={viaje} />
}

function Contenido({ viaje }: { viaje: ViajeDetallado }) {
  const navegar = useNavigate()
  const usuario = useSesion((s) => s.usuario)
  const config = useConfiguracion()
  const despachador = useUsuario(viaje.despachador_id ?? undefined)
  const enCurso = useViajeEnCurso(usuario?.id)
  const periodoCerrado = usePeriodoCerrado(viaje.conductor_id, viaje.fecha)
  const [iniciando, setIniciando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<'iniciar' | 'efectivo' | null>(null)
  const [marcando, setMarcando] = useState(false)
  const completado = viaje.estado === 'completado'
  const minutos = minutosDeViaje(viaje)
  const editable = puedeEditarViaje(viaje)
  const calculo = config && completado ? calcularCobroDeViaje(viaje, viaje.tarifa, config) : null
  const pasajeros = `${viaje.pasajeros} ${viaje.pasajeros === 1 ? 'pasajero' : 'pasajeros'}`

  async function iniciar() {
    setError(null)
    setIniciando(true)
    try {
      await iniciarViaje(viaje.id)
      notificar({ texto: `Viaje iniciado · ${viaje.codigo}${sufijoSinConexion()}` })
      navegar(`/app/viajes/${viaje.id}/en-curso`)
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos iniciar el viaje. Intenta de nuevo.')
      setIniciando(false)
    }
  }

  async function pagadoEnEfectivo() {
    setError(null)
    setMarcando(true)
    try {
      await marcarPagadoEnEfectivo(viaje.id)
      notificar({ texto: `Listo: ${viaje.codigo} quedó pagado en efectivo${sufijoSinConexion()}` })
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos guardar el pago. Intenta de nuevo.')
    } finally {
      setMarcando(false)
      setConfirmar(null)
    }
  }

  const accion =
    viaje.estado === 'programado' ? (
      <Boton
        anchoCompleto
        cargando={iniciando}
        textoCargando="Iniciando…"
        disabled={!!enCurso || !!periodoCerrado}
        icono={<Play aria-hidden="true" size={20} strokeWidth={2} />}
        onClick={() => setConfirmar('iniciar')}
      >
        Iniciar viaje
      </Boton>
    ) : viaje.estado === 'en_curso' ? (
      <BotonEnlace a={`/app/viajes/${viaje.id}/${viaje.fin_at ? 'completar' : 'en-curso'}`} anchoCompleto>
        {viaje.fin_at ? 'Completar datos' : 'Volver al viaje'}
      </BotonEnlace>
    ) : completado && viaje.estado_pago === 'pendiente' ? (
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <Boton anchoCompleto icono={<Banknote aria-hidden="true" size={20} strokeWidth={2} />} onClick={() => setConfirmar('efectivo')}>
          Me pagaron en efectivo
        </Boton>
        <BotonEnlace
          a={`/app/pagos/nuevo?viaje=${viaje.id}`}
          variante="secundario"
          anchoCompleto
          icono={<Upload aria-hidden="true" size={20} strokeWidth={2} />}
        >
          Me transfirieron (subir foto)
        </BotonEnlace>
      </div>
    ) : null

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo={viaje.codigo}
        subtitulo={formatearFecha(fechaDesdeIso(viaje.fecha))}
        volverA="/app/viajes"
        acciones={
          completado ? (
            <MenuAcciones
              etiqueta={`Acciones del viaje ${viaje.codigo}`}
              acciones={[
                {
                  texto: 'Editar',
                  icono: Pencil,
                  alPresionar: () => navegar(`/app/viajes/${viaje.id}/completar`),
                  deshabilitada: editable ? undefined : 'Para corregir este viaje, avisa al administrador.',
                },
              ]}
            />
          ) : undefined
        }
        className="[&>div:last-child]:w-auto"
      />

      <div className="flex flex-wrap gap-2">
        <InsigniaViaje estado={viaje.estado} />
        <InsigniaPagoViaje viaje={viaje} />
      </div>

      {viaje.estado === 'cancelado' && (
        <Aviso tono="peligro" titulo="Viaje cancelado por despacho">
          {viaje.motivo_cancelacion ? `Motivo: ${viaje.motivo_cancelacion}` : 'Sin motivo registrado.'}
        </Aviso>
      )}
      {error && <Aviso tono="peligro">{error}</Aviso>}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          <Tarjeta className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-semibold">{viaje.nombre_pasajero}</p>
                <p className="text-sm text-texto-2">
                  {viaje.telefono_pasajero ? <span className="cifras">{viaje.telefono_pasajero}</span> : 'Sin teléfono registrado'} · {pasajeros}
                </p>
              </div>
              {viaje.telefono_pasajero && <BotonLlamar nombre={viaje.nombre_pasajero} telefono={viaje.telefono_pasajero} soloIcono />}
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

          <Tarjeta className="p-5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
              <dt className="text-texto-2">Empresa</dt>
              <dd className="min-w-0 font-medium">{nombreEmpresa(viaje.empresa)}</dd>
              <dt className="text-texto-2">Tarifa</dt>
              <dd className="font-medium">{viaje.tarifa?.nombre ?? 'Cobro manual'}</dd>
              <dt className="text-texto-2">Vehículo</dt>
              <dd>{viaje.vehiculo ? <ChipPatente patente={viaje.vehiculo.patente} /> : '—'}</dd>
              {completado && (
                <>
                  <dt className="text-texto-2">Comentario</dt>
                  <dd className="min-w-0">{viaje.comentario || '—'}</dd>
                </>
              )}
              {viaje.notas_despacho && (
                <>
                  <dt className="text-texto-2">Nota</dt>
                  <dd className="min-w-0">{viaje.notas_despacho}</dd>
                </>
              )}
              <dt className="text-texto-2">Creado por</dt>
              <dd>{viaje.origen_registro === 'despacho' ? `Despacho${despachador ? ` · ${despachador.nombre}` : ''}` : 'Registrado por ti'}</dd>
            </dl>
          </Tarjeta>
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:col-span-5">
          {calculo && (
            <TarjetaCalculoViaje
              modo="lectura"
              rol="conductor"
              calculo={calculo}
              tarifa={viaje.tarifa ?? null}
              km={viaje.km}
              minutos={minutos}
              nombrePasajero={viaje.nombre_pasajero}
            />
          )}
          {viaje.pagos.length > 0 && (
            <section aria-labelledby="titulo-pago" className="flex flex-col gap-3">
              <h2 id="titulo-pago" className="text-lg font-bold">
                Pago
              </h2>
              <ul className="divide-y divide-borde rounded-tarjeta bg-superficie shadow-tarjeta">
                {viaje.pagos.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                    <IconoFila icono={CircleCheck} concepto="exito" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        Transferencia <span className="cifras">{formatearCLP(p.monto)}</span>
                      </p>
                      {p.viaje_ids.length > 1 && (
                        <p className="text-sm text-texto">
                          Cubre <span className="cifras">{p.viaje_ids.length}</span> viajes
                          {viaje.estado_pago === 'pagado' && viaje.pago_movil !== null && (
                            <>
                              {' '}
                              · este viaje <span className="cifras font-semibold">{formatearCLP(viaje.pago_movil)}</span>
                            </>
                          )}
                        </p>
                      )}
                      <p className="text-sm text-texto-2">
                        {fechaCorta(fechaDesdeIso(p.fecha))}
                        {p.numero_operacion && (
                          <>
                            {' '}
                            · N.º op. <span className="cifras">{p.numero_operacion}</span>
                          </>
                        )}
                      </p>
                    </div>
                    {p.comprobante_local && <BotonVerFoto fotoId={p.comprobante_local} etiqueta="Ver comprobante" titulo="Comprobante de pago" />}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {accion && (
            <BarraAccionFija>
              {accion}
            </BarraAccionFija>
          )}
          {viaje.estado === 'programado' && periodoCerrado ? (
            <p className="text-sm text-texto-2">La liquidación de este mes está cerrada. Pide al administrador que la reabra.</p>
          ) : (
            viaje.estado === 'programado' &&
            enCurso && <p className="text-sm text-texto-2">Termina el viaje en curso para iniciar otro.</p>
          )}
        </div>
      </div>

      <Modal
        abierto={confirmar !== null}
        alCerrar={() => setConfirmar(null)}
        tamano="confirmacion"
        titulo={confirmar === 'efectivo' ? '¿Te pagaron en efectivo?' : '¿Empezar este viaje?'}
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setConfirmar(null)}>
              {confirmar === 'efectivo' ? 'No' : 'No, todavía no'}
            </Boton>
            <Boton
              cargando={confirmar === 'efectivo' ? marcando : iniciando}
              onClick={() => {
                if (confirmar === 'efectivo') void pagadoEnEfectivo()
                else {
                  setConfirmar(null)
                  void iniciar()
                }
              }}
            >
              {confirmar === 'efectivo' ? 'Sí, me pagaron' : 'Sí, empezar'}
            </Boton>
          </>
        }
      >
        <p className="text-base">
          {confirmar === 'efectivo' ? (
            <>
              El viaje <strong>{viaje.codigo}</strong> quedará como pagado:{' '}
              <strong className="cifras">{formatearCLP(viaje.pago_movil ?? 0)}</strong>. No necesitas subir foto.
            </>
          ) : (
            <>
              Viaje {viaje.hora_programada ? <>de las <strong className="cifras">{viaje.hora_programada}</strong></> : 'sin hora'} con{' '}
              <strong>{viaje.nombre_pasajero}</strong>. El reloj empieza a correr apenas confirmes.
            </>
          )}
        </p>
      </Modal>
    </div>
  )
}
