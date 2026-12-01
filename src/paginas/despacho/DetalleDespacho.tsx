import { Ban, Copy, Pencil, Phone, RotateCcw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { alertasDespacho } from '@/componentes/despacho/despacho'
import { ModalCancelarViaje } from '@/componentes/despacho/ModalCancelarViaje'
import { Aviso, BarraAccionFija, Boton, BotonEnlace, ChipPatente, EncabezadoPagina, Insignia, notificar, Tarjeta } from '@/componentes/ui'
import {
  eventosDeViaje,
  formatearDuracion,
  InsigniaViaje,
  LineaTiempoViaje,
  minutosDeViaje,
  RutaViaje,
  type EventoViaje,
} from '@/componentes/viaje'
import { useUsuario, useViaje } from '@/datos/consultas'
import { reactivarViaje } from '@/datos/repositorio'
import { useAhora } from '@/hooks/useAhora'
import { useBaseDespacho } from '@/hooks/useBaseDespacho'
import { formatearFecha, formatearHora, formatearKm } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso } from '@/lib/periodo'
import { empresaCorta } from '@/lib/texto'

/** Detalle de viaje para el despacho (spec UX B3): sin tarjeta de cálculo, montos ni tarifa. */
export function DetalleDespacho() {
  const { id } = useParams()
  const base = useBaseDespacho()
  const viaje = useViaje(id)
  const despachador = useUsuario(viaje?.despachador_id ?? undefined)
  const ahora = useAhora(30_000)
  const [aCancelar, setACancelar] = useState(false)
  const [reactivando, setReactivando] = useState(false)

  if (viaje === undefined) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <EncabezadoPagina titulo="Detalle del viaje" volverA={base} />
        <div className="h-64 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
      </div>
    )
  }
  if (viaje === null) {
    return (
      <div className="flex flex-col gap-6">
        <EncabezadoPagina titulo="Detalle del viaje" volverA={base} />
        <Aviso tono="peligro" titulo="No encontramos el viaje">
          Puede que se haya eliminado. Vuelve al tablero.
        </Aviso>
      </div>
    )
  }

  const editable = viaje.estado === 'programado' || viaje.estado === 'en_curso'
  const minutos = minutosDeViaje(viaje)
  const alertas = alertasDespacho(viaje, ahora)
  // Sin pagos: su detalle incluye montos, que el despacho no ve
  const eventos: EventoViaje[] = eventosDeViaje(viaje, [])
  if (viaje.origen_registro === 'despacho' && viaje.conductor) {
    // El conductor original es el anterior al primer cambio de conductor (si lo hubo)
    const original = viaje.historial?.find((c) => c.conductor_anterior)?.conductor_anterior ?? viaje.conductor.nombre
    eventos.splice(1, 0, { tipo: 'asignado', fecha: viaje.creado_at, detalle: `A ${original}` })
  }
  if (eventos[0] && despachador) eventos[0] = { ...eventos[0], detalle: despachador.nombre }

  async function reactivar() {
    if (!viaje) return
    setReactivando(true)
    try {
      await reactivarViaje(viaje.id)
      notificar({ texto: 'Viaje reactivado. Quedó programado.' })
    } catch (e) {
      console.error('No se pudo reactivar el viaje', e)
      notificar({ texto: 'No pudimos reactivar el viaje. Intenta de nuevo.' })
    } finally {
      setReactivando(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo={viaje.codigo}
        subtitulo={
          <span className="inline-flex flex-wrap items-center gap-2">
            {formatearFecha(fechaDesdeIso(viaje.fecha))}
            <InsigniaViaje estado={viaje.estado} />
            {alertas.map((a) => (
              <Insignia key={a} tono="alerta">
                {a}
              </Insignia>
            ))}
          </span>
        }
        volverA={base}
        acciones={
          editable ? (
            <Boton
              variante="peligro"
              tamano="normal"
              icono={<Ban aria-hidden="true" size={18} strokeWidth={2} />}
              onClick={() => setACancelar(true)}
            >
              Cancelar viaje
            </Boton>
          ) : viaje.estado === 'cancelado' ? (
            <Boton
              variante="secundario"
              tamano="normal"
              cargando={reactivando}
              icono={<RotateCcw aria-hidden="true" size={18} strokeWidth={2} />}
              onClick={reactivar}
            >
              Reactivar viaje
            </Boton>
          ) : undefined
        }
      />

      {viaje.estado === 'cancelado' && (
        <Aviso tono="peligro" titulo="Viaje cancelado">
          Motivo: {viaje.motivo_cancelacion ?? 'sin motivo'} · {fechaCorta(viaje.actualizado_at)} {formatearHora(viaje.actualizado_at)}
        </Aviso>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Bloque titulo="Pasajero">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg font-semibold">{viaje.nombre_pasajero || 'Pasajero sin nombre'}</p>
                <p className="text-sm text-texto-2">
                  {viaje.pasajeros} {viaje.pasajeros === 1 ? 'pasajero' : 'pasajeros'}
                  {viaje.telefono_pasajero && <span className="cifras"> · {viaje.telefono_pasajero}</span>}
                </p>
              </div>
              {viaje.telefono_pasajero && (
                <a
                  href={`tel:${viaje.telefono_pasajero.replace(/\s/g, '')}`}
                  className="inline-flex h-tactil items-center gap-2 rounded-input border border-borde px-4 text-sm font-semibold text-primario hover:bg-primario-suave"
                >
                  <Phone aria-hidden="true" size={18} strokeWidth={2} />
                  Llamar
                </a>
              )}
            </div>
          </Bloque>

          <Bloque titulo="Ruta">
            <RutaViaje
              origen={viaje.origen}
              destino={viaje.destino}
              horaInicio={viaje.inicio_at ? formatearHora(viaje.inicio_at) : (viaje.hora_programada ?? undefined)}
              horaFin={viaje.fin_at ? formatearHora(viaje.fin_at) : undefined}
            />
            {viaje.estado !== 'completado' && viaje.km_estimado != null && (
              <p className="mt-4 border-t border-borde pt-4 text-sm text-texto-2">
                Ruta estimada: <span className="cifras font-semibold text-texto">{formatearKm(viaje.km_estimado)}</span>
                {viaje.minutos_estimados != null && (
                  <>
                    {' · '}
                    <span className="cifras font-semibold text-primario">{formatearDuracion(viaje.minutos_estimados)}</span>
                  </>
                )}
              </p>
            )}
            {viaje.estado === 'completado' && (
              <p className="cifras mt-4 border-t border-borde pt-4 text-sm text-texto">
                {viaje.inicio_at && `Inicio ${formatearHora(viaje.inicio_at)}`}
                {viaje.fin_at && ` · Término ${formatearHora(viaje.fin_at)}`}
                {minutos !== null && ` · ${formatearDuracion(minutos)}`}
                {viaje.km !== null && ` · ${formatearKm(viaje.km)}`}
              </p>
            )}
          </Bloque>

          <Bloque titulo="Asignación">
            <dl className="grid gap-4 sm:grid-cols-3">
              <Dato etiqueta="Conductor">{viaje.conductor?.nombre ?? 'Sin conductor'}</Dato>
              <Dato etiqueta="Vehículo">
                {viaje.vehiculo ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <ChipPatente patente={viaje.vehiculo.patente} />
                    <span className="text-sm text-texto-2">
                      {viaje.vehiculo.marca} {viaje.vehiculo.modelo}
                    </span>
                  </span>
                ) : (
                  'Sin vehículo'
                )}
              </Dato>
              <Dato etiqueta="Empresa">{viaje.empresa ? empresaCorta(viaje.empresa.nombre) : '—'}</Dato>
            </dl>
            {viaje.notas_despacho && (
              <div className="mt-4 rounded-input bg-fondo p-3">
                <p className="text-xs font-medium text-texto-2">Notas para el conductor</p>
                <p className="mt-1 text-sm whitespace-pre-line">{viaje.notas_despacho}</p>
              </div>
            )}
          </Bloque>
        </div>

        <Bloque titulo="Línea de tiempo">
          <LineaTiempoViaje eventos={eventos} />
          {viaje.estado === 'programado' && (
            <p className="mt-3 text-sm text-texto-2">El conductor lo verá en su pantalla Hoy y lo iniciará al recoger al pasajero.</p>
          )}
        </Bloque>
      </div>

      <BarraAccionFija>
        {editable && (
          <BotonEnlace
            a={`${base}/nuevo?duplicar=${viaje.id}`}
            variante="secundario"
            icono={<Copy aria-hidden="true" size={20} strokeWidth={2} />}
          >
            Duplicar
          </BotonEnlace>
        )}
        {editable ? (
          <BotonEnlace a={`${base}/nuevo?editar=${viaje.id}`} icono={<Pencil aria-hidden="true" size={20} strokeWidth={2} />}>
            Editar viaje
          </BotonEnlace>
        ) : (
          <BotonEnlace a={`${base}/nuevo?duplicar=${viaje.id}`} icono={<Copy aria-hidden="true" size={20} strokeWidth={2} />}>
            Duplicar viaje
          </BotonEnlace>
        )}
      </BarraAccionFija>

      <ModalCancelarViaje viaje={aCancelar ? viaje : null} alCerrar={() => setACancelar(false)} />
    </div>
  )
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Tarjeta className="p-4 sm:p-5">
      <h2 className="mb-3 text-base font-bold">{titulo}</h2>
      {children}
    </Tarjeta>
  )
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-texto-2">{etiqueta}</dt>
      <dd className="mt-1 text-base">{children}</dd>
    </div>
  )
}
