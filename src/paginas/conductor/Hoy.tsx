import { CalendarCheck, Fuel, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import {
  FilaViajeHoy,
  primerNombre,
  ResumenDia,
  sufijoSinConexion,
  TarjetaProximoViaje,
  TarjetaVehiculoDia,
  TarjetaViajeActivo,
  tiempoRelativo,
  useTituloPagina,
} from '@/componentes/conductor'
import { Aviso, Boton, BotonEnlace, EstadoVacio, ListaFilas, Modal, notificar, Tarjeta } from '@/componentes/ui'
import { usePeriodoCerrado, useVehiculoDelDia, useViajeEnCurso, useViajes, useViajesHoyConductor } from '@/datos/consultas'
import { ErrorNegocio, iniciarViaje } from '@/datos/repositorio'
import { useAhora } from '@/hooks/useAhora'
import { formatearFecha } from '@/lib/formato'
import { resumirViajes } from '@/lib/negocio'
import { desplazarFechaIso, hoyIso } from '@/lib/periodo'
import { useSesion } from '@/stores/sesion'

/** A1 · Hoy: vehículo del día, próximo viaje (o en curso), viajes de hoy, resumen y acciones secundarias. */
export function Hoy() {
  useTituloPagina('Hoy')
  const navegar = useNavigate()
  const usuario = useSesion((s) => s.usuario)
  const ahora = useAhora(60_000)
  const viajes = useViajesHoyConductor(usuario?.id)
  const enCurso = useViajeEnCurso(usuario?.id)
  const vehiculo = useVehiculoDelDia(usuario?.id)
  const manana = useViajes({ conductorId: usuario?.id, fecha: desplazarFechaIso(hoyIso(ahora), 1), estado: 'programado' })
  const periodoCerrado = usePeriodoCerrado(usuario?.id, hoyIso(ahora))
  const [iniciando, setIniciando] = useState<string | null>(null)
  const [errorInicio, setErrorInicio] = useState<string | null>(null)
  // Iniciar pide confirmación: un toque accidental no debe echar a correr el reloj
  const [porIniciar, setPorIniciar] = useState<{ id: string; codigo: string; hora: string | null; pasajero: string; falta: string | null } | null>(null)

  const cargando = viajes === undefined || enCurso === undefined
  const proximo = viajes?.find((v) => v.estado === 'programado')
  const resumen = resumirViajes(viajes ?? [])
  const porCobrar = resumen.pendiente_pago

  async function iniciar(id: string, codigo: string) {
    setErrorInicio(null)
    setIniciando(id)
    try {
      await iniciarViaje(id)
      notificar({ texto: `Viaje iniciado · ${codigo}${sufijoSinConexion()}` })
      navegar(`/app/viajes/${id}/en-curso`)
    } catch (e) {
      setErrorInicio(e instanceof ErrorNegocio ? e.message : 'No pudimos iniciar el viaje. Intenta de nuevo.')
    } finally {
      setIniciando(null)
    }
  }

  const accionesSecundarias = (
    <div className="flex flex-col gap-3">
      <BotonEnlace a="/app/viajes/nuevo" variante="secundario" anchoCompleto icono={<Plus aria-hidden="true" size={20} strokeWidth={2} className="text-primario" />}>
        Registrar viaje sin despacho
      </BotonEnlace>
      <BotonEnlace
        a="/app/combustible/nueva"
        variante="secundario"
        anchoCompleto
        icono={<Fuel aria-hidden="true" size={20} strokeWidth={2} className="text-combustible" />}
      >
        Registrar carga de combustible
      </BotonEnlace>
    </div>
  )

  function bloquePrincipal() {
    if (cargando) return <div aria-hidden="true" className="h-[220px] rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
    if (viajes.length === 0)
      return (
        <Tarjeta>
          <EstadoVacio
            icono={CalendarCheck}
            concepto="tiempo"
            titulo="No tienes viajes asignados hoy"
            descripcion="Cuando despacho te asigne uno, aparecerá aquí."
            accion={
              <BotonEnlace a="/app/viajes/nuevo" variante="secundario">
                Registrar viaje sin despacho
              </BotonEnlace>
            }
          />
        </Tarjeta>
      )
    return (
      <>
        {errorInicio && (
          <Aviso
            tono="alerta"
            accion={
              enCurso ? (
                <BotonEnlace a={`/app/viajes/${enCurso.id}/en-curso`} variante="secundario" tamano="normal">
                  Ir al viaje
                </BotonEnlace>
              ) : undefined
            }
          >
            {errorInicio}
          </Aviso>
        )}
        {enCurso && <TarjetaViajeActivo viaje={enCurso} />}
        {proximo ? (
          <TarjetaProximoViaje
            viaje={proximo}
            ahora={ahora}
            bloqueado={!!enCurso || !!periodoCerrado}
            motivoBloqueo={
              periodoCerrado && !enCurso ? 'La liquidación de este mes está cerrada. Pide al administrador que la reabra.' : undefined
            }
            iniciando={iniciando === proximo.id}
            alIniciar={() => {
              const relativo = tiempoRelativo(proximo, ahora)
              setPorIniciar({
                id: proximo.id,
                codigo: proximo.codigo,
                hora: proximo.hora_programada,
                pasajero: proximo.nombre_pasajero,
                falta: relativo && !relativo.atrasado && relativo.texto.startsWith('en ') ? relativo.texto.slice(3) : null,
              })
            }}
          />
        ) : (
          !enCurso && (
            <Aviso tono="exito" titulo="Terminaste los viajes de hoy">
              {manana && manana.length > 0
                ? `Mañana tienes ${manana.length} ${manana.length === 1 ? 'viaje programado' : 'viajes programados'}.`
                : 'Por ahora no tienes viajes programados para mañana.'}
            </Aviso>
          )
        )}
        <section aria-labelledby="titulo-viajes-hoy" className="flex flex-col gap-3">
          <h2 id="titulo-viajes-hoy" className="text-lg font-bold">
            Viajes de hoy ({viajes.length})
          </h2>
          <ListaFilas aria-label="Viajes de hoy">
            {viajes.map((v) => (
              <FilaViajeHoy key={v.id} viaje={v} />
            ))}
          </ListaFilas>
        </section>
      </>
    )
  }

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <header>
        <p className="text-sm text-texto-2">{formatearFecha(ahora)}</p>
        <h1 className="text-2xl font-bold lg:text-[28px] lg:leading-9">Hola, {primerNombre(usuario?.nombre)}</h1>
      </header>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="contents lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:flex lg:flex-col lg:gap-6">
          <TarjetaVehiculoDia vehiculo={vehiculo} className="max-lg:order-1" />
          <section aria-labelledby="titulo-tu-dia" className="flex flex-col gap-3 max-lg:order-3">
            <h2 id="titulo-tu-dia" className="text-lg font-bold">
              Tu día
            </h2>
            {cargando ? (
              <div aria-hidden="true" className="h-36 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
            ) : (
              <ResumenDia
                viajes={resumen.completados}
                km={resumen.km}
                cobrado={resumen.cobrado}
                comision={resumen.comision}
                porCobrar={porCobrar}
              />
            )}
          </section>
          <div className="max-lg:order-4">{accionesSecundarias}</div>
        </div>
        <div className="flex min-w-0 flex-col gap-6 max-lg:order-2 lg:col-span-7 lg:col-start-1 lg:row-start-1">{bloquePrincipal()}</div>
      </div>

      <Modal
        abierto={porIniciar !== null}
        alCerrar={() => setPorIniciar(null)}
        titulo="¿Empezar este viaje?"
        tamano="confirmacion"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setPorIniciar(null)}>
              No, todavía no
            </Boton>
            <Boton
              cargando={iniciando !== null}
              textoCargando="Empezando…"
              onClick={() => {
                if (!porIniciar) return
                const { id, codigo } = porIniciar
                setPorIniciar(null)
                void iniciar(id, codigo)
              }}
            >
              Sí, empezar
            </Boton>
          </>
        }
      >
        {porIniciar && (
          <div className="flex flex-col gap-2 text-base">
            <p>
              Viaje {porIniciar.hora ? <>de las <strong className="cifras">{porIniciar.hora}</strong></> : 'sin hora'} con{' '}
              <strong>{porIniciar.pasajero}</strong>.
            </p>
            {porIniciar.falta && <p className="text-alerta">Todavía faltan {porIniciar.falta} para la hora del viaje.</p>}
            <p className="text-texto-2">El reloj del viaje empieza a correr apenas confirmes.</p>
          </div>
        )}
      </Modal>
    </div>
  )
}
