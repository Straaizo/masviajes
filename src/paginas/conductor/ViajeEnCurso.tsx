import { ArrowLeft, Ban, CircleStop, ClipboardCheck, Route } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { BotonLlamar, Cronometro, nombreEmpresa, sufijoSinConexion, useSegundosViaje, useTituloPagina } from '@/componentes/conductor'
import { Aviso, BarraAccionFija, Boton, BotonEnlace, CampoTexto, ChipPatente, EstadoVacio, Modal, notificar, Tarjeta } from '@/componentes/ui'
import { InsigniaViaje, RutaViaje } from '@/componentes/viaje'
import { useViaje, type ViajeDetallado } from '@/datos/consultas'
import { cancelarViaje, ErrorNegocio, terminarViaje } from '@/datos/repositorio'
import { formatearHora } from '@/lib/formato'

/** A2 · Viaje en curso: cronómetro, pasajero, ruta y "Terminar viaje". */
export function ViajeEnCurso() {
  const { id } = useParams()
  const viaje = useViaje(id)
  useTituloPagina('Viaje en curso')

  if (viaje === undefined) return <Esqueleto />
  if (viaje === null)
    return (
      <div className="mx-auto max-w-[640px] px-5 py-8">
        <EstadoVacio
          icono={Route}
          titulo="No encontramos este viaje"
          descripcion="Puede que se haya eliminado o que el enlace no sea correcto."
          accion={<BotonEnlace a="/app">Volver a Hoy</BotonEnlace>}
        />
      </div>
    )
  if (viaje.estado !== 'en_curso') return <Navigate to={`/app/viajes/${viaje.id}`} replace />
  return <Contenido viaje={viaje} />
}

function Contenido({ viaje }: { viaje: ViajeDetallado }) {
  const navegar = useNavigate()
  const segundos = useSegundosViaje(viaje)
  const [terminando, setTerminando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cancelando, setCancelando] = useState(false)
  // Terminar pide confirmación: el botón queda donde cae el dedo
  const [confirmarFin, setConfirmarFin] = useState(false)
  const terminado = !!viaje.fin_at
  const minutos = Math.floor(segundos / 60)
  const inicio = viaje.inicio_at ? formatearHora(viaje.inicio_at) : '—'
  const pasajeros = `${viaje.pasajeros} ${viaje.pasajeros === 1 ? 'pasajero' : 'pasajeros'}`

  // Mantener la pantalla encendida mientras el viaje está en curso
  useEffect(() => {
    let bloqueo: WakeLockSentinel | null = null
    let activo = true
    async function pedir() {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          const s = await navigator.wakeLock.request('screen')
          if (activo) bloqueo = s
          else void s.release()
        }
      } catch {
        // el navegador no lo permite (batería baja, permisos): se ignora
      }
    }
    void pedir()
    const alVolver = () => void pedir()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      activo = false
      document.removeEventListener('visibilitychange', alVolver)
      void bloqueo?.release().catch(() => undefined)
    }
  }, [])

  async function terminar() {
    setError(null)
    if (terminado) {
      navegar(`/app/viajes/${viaje.id}/completar`)
      return
    }
    setTerminando(true)
    try {
      await terminarViaje(viaje.id)
      notificar({ texto: `Viaje terminado. Completa los datos para guardarlo.${sufijoSinConexion()}` })
      navegar(`/app/viajes/${viaje.id}/completar`)
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos terminar el viaje. Intenta de nuevo.')
      setTerminando(false)
    }
  }

  const botonTerminar = (
    <Boton
      anchoCompleto
      cargando={terminando}
      textoCargando="Terminando…"
      icono={terminado ? <ClipboardCheck aria-hidden="true" size={20} strokeWidth={2} /> : <CircleStop aria-hidden="true" size={20} strokeWidth={2} />}
      onClick={() => (terminado ? void terminar() : setConfirmarFin(true))}
    >
      {terminado ? 'Completar datos' : 'Terminar viaje'}
    </Boton>
  )

  const modalFin = (
    <Modal
      abierto={confirmarFin}
      alCerrar={() => setConfirmarFin(false)}
      titulo="¿Llegaste al destino?"
      tamano="confirmacion"
      acciones={
        <>
          <Boton variante="secundario" onClick={() => setConfirmarFin(false)}>
            Seguir en viaje
          </Boton>
          <Boton
            onClick={() => {
              setConfirmarFin(false)
              void terminar()
            }}
          >
            Sí, terminar viaje
          </Boton>
        </>
      }
    >
      <p className="text-base">
        Se detiene el reloj en <strong className="cifras">{minutos} min</strong>. Después anotas los km y cómo pagó el pasajero.
      </p>
    </Modal>
  )

  const llamar = viaje.telefono_pasajero ? (
    <BotonLlamar nombre={viaje.nombre_pasajero} telefono={viaje.telefono_pasajero} texto="Llamar al pasajero" anchoCompleto />
  ) : (
    <p className="text-sm text-texto-2">Sin teléfono registrado</p>
  )

  return (
    <div className="lg:mx-auto lg:max-w-[1120px] lg:px-8 lg:py-8">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
          {/* Encabezado tinta: a sangre en móvil, tarjeta en escritorio */}
          <header className="sobre-oscuro bg-tinta px-5 pt-3 pb-8 text-white lg:rounded-tarjeta lg:px-6 lg:pt-4">
            <div className="flex min-h-14 items-center gap-3">
              <Link
                to="/app"
                aria-label="Volver a Hoy"
                className="inline-flex min-h-tactil min-w-tactil items-center justify-center rounded-input text-white hover:bg-tinta-2"
              >
                <ArrowLeft aria-hidden="true" size={24} strokeWidth={2} />
              </Link>
              <InsigniaViaje estado="en_curso" className="bg-tinta-2 text-primario-oscuro" />
              <span className="cifras ml-auto text-sm text-sobre-oscuro">{viaje.codigo}</span>
            </div>
            <h1 className="sr-only">Viaje en curso {viaje.codigo}</h1>
            <div className="mt-4 flex flex-col items-center gap-1 text-center">
              <Cronometro viaje={viaje} className="text-[44px] leading-none font-bold lg:text-[56px]" />
              <p className="text-sm text-sobre-oscuro">
                {terminado ? 'Terminado' : 'Inicio'} <span className="cifras">{terminado && viaje.fin_at ? formatearHora(viaje.fin_at) : inicio}</span> ·{' '}
                <span className="cifras">{minutos}</span> min
              </p>
            </div>
          </header>

          <div className="flex flex-col gap-4 px-5 lg:px-0">
            {terminado && (
              <Aviso tono="info" titulo="Viaje terminado">
                Falta completar los datos (km, peaje y medio de pago) para guardarlo.
              </Aviso>
            )}
            <Tarjeta className="flex flex-col gap-3 p-5">
              <p className="text-sm text-texto-2">Pasajero</p>
              <div>
                <p className="text-lg font-semibold">{viaje.nombre_pasajero}</p>
                <p className="text-sm text-texto-2">
                  {viaje.telefono_pasajero && <span className="cifras">{viaje.telefono_pasajero} · </span>}
                  {pasajeros}
                </p>
              </div>
              <div className="lg:hidden">{llamar}</div>
            </Tarjeta>
            <Tarjeta className="flex flex-col gap-4 p-5">
              <RutaViaje origen={viaje.origen} destino={viaje.destino} />
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-borde pt-4 text-sm">
                <dt className="text-texto-2">Empresa</dt>
                <dd className="min-w-0 font-medium">{nombreEmpresa(viaje.empresa)}</dd>
                <dt className="text-texto-2">Tarifa</dt>
                <dd className="font-medium">{viaje.tarifa?.nombre ?? 'Cobro manual'}</dd>
                <dt className="text-texto-2">Vehículo</dt>
                <dd>{viaje.vehiculo ? <ChipPatente patente={viaje.vehiculo.patente} /> : '—'}</dd>
              </dl>
            </Tarjeta>
            {viaje.notas_despacho && (
              <Aviso tono="info" titulo="Nota de despacho">
                {viaje.notas_despacho}
              </Aviso>
            )}
            {error && <Aviso tono="peligro">{error}</Aviso>}
          </div>
        </div>

        {/* Escritorio: acciones fijas a la derecha */}
        <aside aria-label="Acciones del viaje" className="hidden flex-col gap-3 lg:sticky lg:top-24 lg:col-span-5 lg:flex">
          <Tarjeta className="flex flex-col gap-3 p-5">
            {llamar}
            {botonTerminar}
          </Tarjeta>
          {viaje.origen_registro === 'conductor' ? (
            <Boton variante="fantasma" className="self-start text-peligro hover:bg-peligro-suave" icono={<Ban aria-hidden="true" size={20} strokeWidth={2} />} onClick={() => setCancelando(true)}>
              Cancelar viaje
            </Boton>
          ) : (
            <p className="px-1 text-sm text-texto-2">Si el viaje no se realizó, avisa a despacho.</p>
          )}
        </aside>
      </div>

      <BarraAccionFija className="lg:hidden">{botonTerminar}</BarraAccionFija>
      <ModalCancelar abierto={cancelando} viajeId={viaje.id} alCerrar={() => setCancelando(false)} />
      {modalFin}
    </div>
  )
}

function ModalCancelar({ abierto, viajeId, alCerrar }: { abierto: boolean; viajeId: string; alCerrar: () => void }) {
  const navegar = useNavigate()
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function confirmar() {
    if (!motivo.trim()) {
      setError('Indica el motivo de la cancelación')
      return
    }
    setGuardando(true)
    try {
      await cancelarViaje(viajeId, motivo)
      notificar({ texto: 'Viaje cancelado' })
      navegar('/app', { replace: true })
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos cancelar el viaje. Intenta de nuevo.')
      setGuardando(false)
    }
  }

  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="¿Cancelar este viaje?"
      descripcion="El viaje quedará cancelado y no se cobrará."
      tamano="confirmacion"
      acciones={
        <>
          <Boton variante="secundario" onClick={alCerrar}>
            Seguir aquí
          </Boton>
          <Boton variante="peligro-solido" cargando={guardando} onClick={() => void confirmar()}>
            Cancelar viaje
          </Boton>
        </>
      }
    >
      <CampoTexto etiqueta="¿Por qué se cancela?" placeholder="Ej.: el cliente no llegó" value={motivo} error={error ?? undefined} onChange={(e) => setMotivo(e.target.value)} />
    </Modal>
  )
}

function Esqueleto() {
  return (
    <div aria-busy="true" aria-label="Cargando viaje" className="flex flex-col gap-4 lg:mx-auto lg:max-w-[1120px] lg:p-8">
      <div className="h-48 bg-segmento motion-safe:animate-pulse lg:rounded-tarjeta" />
      <div className="mx-5 h-32 rounded-tarjeta bg-segmento motion-safe:animate-pulse lg:mx-0" />
    </div>
  )
}
