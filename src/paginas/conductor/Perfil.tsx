import { CircleHelp, CloudOff, Download, KeyRound, LogOut, RefreshCw, Smartphone, Users } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { PasosInstalarIos } from '@/componentes/comunes/TarjetaInstalarApp'
import { TarjetaVehiculoDia } from '@/componentes/conductor'
import {
  Boton,
  EncabezadoPagina,
  FilaLista,
  IconoFila,
  ListaFilas,
  Modal,
  Tarjeta,
} from '@/componentes/ui'
import { usePendientesSincronizar, useVehiculos } from '@/datos/consultas'
import { reintentarSincronizacion, useSincronizacion } from '@/datos/sincronizacion'
import { useConexion } from '@/hooks/useConexion'
import { useInstalarPwa } from '@/hooks/useInstalarPwa'
import { cn } from '@/lib/cn'
import { ETIQUETAS_ROL } from '@/lib/etiquetas'
import { iniciales } from '@/lib/texto'
import { CLAVE_DEMO, CUENTAS_DEMO, destinoPorRol, useSesion } from '@/stores/sesion'

const VERSION = '2.0.0-demo'

type Ayuda = 'clave' | 'contacto' | 'ios' | null

function registros(n: number) {
  return `${n} ${n === 1 ? 'registro' : 'registros'}`
}

export function Perfil() {
  const navegar = useNavigate()
  const usuario = useSesion((s) => s.usuario)
  const salir = useSesion((s) => s.salir)
  const vehiculos = useVehiculos()
  const vehiculo = vehiculos === undefined ? undefined : (vehiculos.find((v) => v.conductor_habitual_id === usuario?.id) ?? null)
  const sincronizando = useSincronizacion((s) => s.sincronizando)
  const ingresar = useSesion((s) => s.ingresar)
  const [cambiarCuenta, setCambiarCuenta] = useState(false)
  const [errorCuenta, setErrorCuenta] = useState<string | null>(null)
  const pendientes = usePendientesSincronizar()
  const enLinea = useConexion()
  const { instalada, puedeInstalar, esIos, instalar } = useInstalarPwa()
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [ayuda, setAyuda] = useState<Ayuda>(null)

  async function alInstalar() {
    try {
      if (puedeInstalar) await instalar()
      else setAyuda('ios')
    } catch (error) {
      console.error('No se pudo instalar la aplicación', error)
    }
  }

  async function sincronizarAhora() {
    try {
      await reintentarSincronizacion()
    } catch (error) {
      console.error('No se pudo sincronizar', error)
    }
  }

  async function entrarComo(correo: string) {
    setErrorCuenta(null)
    try {
      const nuevo = await ingresar(correo, CLAVE_DEMO, true)
      setCambiarCuenta(false)
      navegar(destinoPorRol(nuevo.rol), { replace: true })
    } catch (error) {
      setErrorCuenta(error instanceof Error ? error.message : 'No pudimos cambiar de cuenta.')
    }
  }

  function cerrarSesion() {
    setConfirmarSalida(false)
    salir()
    navegar('/ingreso', { replace: true })
  }

  const mostrarInstalar = !instalada && (puedeInstalar || esIos)

  return (
    <div className="flex flex-col gap-6 lg:max-w-[960px] lg:gap-8">
      <EncabezadoPagina titulo="Perfil" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-8 [&>*]:min-w-0">
        <div className="flex min-w-0 flex-col gap-6">
          {usuario && (
            <Tarjeta>
              <div className="flex items-center gap-4">
                <span
                  aria-hidden="true"
                  className="grid size-14 shrink-0 place-items-center rounded-full bg-primario-suave font-titulo text-lg font-bold text-primario"
                >
                  {iniciales(usuario.nombre)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-titulo text-lg font-bold">{usuario.nombre}</p>
                  <p className="cifras text-sm text-texto-2">
                    {ETIQUETAS_ROL[usuario.rol]} · {usuario.rut}
                  </p>
                </div>
              </div>
              <dl className="mt-4 grid gap-3 border-t border-borde pt-4 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-texto-2">Correo</dt>
                  <dd className="truncate font-medium">{usuario.correo}</dd>
                </div>
                {usuario.telefono && (
                  <div className="min-w-0">
                    <dt className="text-texto-2">Teléfono</dt>
                    <dd className="cifras font-medium">{usuario.telefono}</dd>
                  </div>
                )}
              </dl>
            </Tarjeta>
          )}

          {usuario?.rol === 'conductor' && (
            <Seccion titulo="Vehículo habitual">
              <TarjetaVehiculoDia vehiculo={vehiculo} titulo="Vehículo habitual" />
            </Seccion>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Seccion titulo="Sincronización">
            <Tarjeta>
              <p className="flex items-center gap-2 font-semibold">
                <span
                  aria-hidden="true"
                  className={cn('size-2.5 shrink-0 rounded-full', pendientes > 0 ? 'bg-alerta' : 'bg-exito')}
                />
                {pendientes > 0 ? `${registros(pendientes)} sin sincronizar` : 'Todo sincronizado'}
              </p>
              <p className="mt-1 text-sm text-texto-2">
                {usuario?.rol === 'conductor' ? 'Tus viajes, cargas y pagos' : 'Los viajes que creas o editas'} se guardan
                primero en este dispositivo, así no pierdes nada aunque no tengas señal.
              </p>
              {!enLinea && (
                <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-alerta">
                  <CloudOff aria-hidden="true" size={16} strokeWidth={2} />
                  Sin conexión
                </p>
              )}
              <Boton
                variante="secundario"
                tamano="normal"
                className="mt-4"
                icono={<RefreshCw aria-hidden="true" size={18} strokeWidth={2} />}
                cargando={sincronizando}
                textoCargando="Sincronizando…"
                disabled={!enLinea || pendientes === 0}
                onClick={() => void sincronizarAhora()}
              >
                Sincronizar ahora
              </Boton>
            </Tarjeta>
          </Seccion>

          <Seccion titulo="Aplicación">
            <ListaFilas>
              {mostrarInstalar && (
                <FilaLista
                  icono={<IconoFila icono={Download} concepto="tiempo" />}
                  titulo="Instalar +Viajes"
                  subtitulo="Acceso directo y uso sin conexión"
                  alPresionar={() => void alInstalar()}
                />
              )}
              <FilaLista
                icono={<IconoFila icono={Users} concepto="tiempo" />}
                titulo="Cambiar de cuenta demo"
                subtitulo="Entra como administradora, despacho u otro conductor"
                alPresionar={() => setCambiarCuenta(true)}
              />
              <FilaLista
                icono={<IconoFila icono={KeyRound} />}
                titulo="Cambiar contraseña"
                alPresionar={() => setAyuda('clave')}
              />
              <FilaLista
                icono={<IconoFila icono={CircleHelp} />}
                titulo="Ayuda y contacto"
                alPresionar={() => setAyuda('contacto')}
              />
              <FilaLista
                icono={<IconoFila icono={Smartphone} />}
                titulo="Versión"
                meta={<span className="cifras text-sm text-texto-2">{VERSION}</span>}
              />
            </ListaFilas>
          </Seccion>

          <Boton
            variante="peligro"
            anchoCompleto
            icono={<LogOut aria-hidden="true" size={20} strokeWidth={2} />}
            onClick={() => setConfirmarSalida(true)}
          >
            Cerrar sesión
          </Boton>
        </div>
      </div>

      <Modal
        abierto={confirmarSalida}
        alCerrar={() => setConfirmarSalida(false)}
        titulo="¿Cerrar sesión?"
        descripcion={
          pendientes > 0
            ? `Tienes ${registros(pendientes)} sin sincronizar. Quedan guardados en este dispositivo y se sincronizarán cuando vuelvas a ingresar.`
            : 'Tendrás que ingresar de nuevo con tu RUT o correo.'
        }
        tamano="confirmacion"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setConfirmarSalida(false)}>
              Cancelar
            </Boton>
            <Boton variante="peligro-solido" onClick={cerrarSesion}>
              Cerrar sesión
            </Boton>
          </>
        }
      />

      <Modal
        abierto={cambiarCuenta}
        alCerrar={() => setCambiarCuenta(false)}
        titulo="Cambiar de cuenta demo"
        descripcion="Salta a otro rol sin escribir la contraseña."
        tamano="confirmacion"
        acciones={
          <Boton variante="secundario" onClick={() => setCambiarCuenta(false)}>
            Cancelar
          </Boton>
        }
      >
        <ul className="flex flex-col gap-2">
          {CUENTAS_DEMO.filter((c) => c.correo !== usuario?.correo).map((c) => (
            <li key={c.correo}>
              <button
                type="button"
                onClick={() => void entrarComo(c.correo)}
                className="flex min-h-tactil w-full flex-col items-start rounded-input border border-borde bg-superficie px-4 py-3 text-left hover:bg-fondo"
              >
                <span className="font-semibold">{c.etiqueta}</span>
                <span className="text-sm text-texto-2">{c.correo}</span>
              </button>
            </li>
          ))}
        </ul>
        {errorCuenta && <p className="mt-3 text-sm text-peligro">{errorCuenta}</p>}
      </Modal>

      <Modal
        abierto={ayuda !== null}
        alCerrar={() => setAyuda(null)}
        titulo={
          ayuda === 'clave' ? 'Cambiar contraseña' : ayuda === 'ios' ? 'Instala +Viajes en tu teléfono' : 'Ayuda y contacto'
        }
        tamano="confirmacion"
        acciones={<Boton onClick={() => setAyuda(null)}>Entendido</Boton>}
      >
        {ayuda === 'clave' && (
          <p className="text-sm">
            El administrador cambia las contraseñas. Pídele una nueva y la usarás la próxima vez que ingreses.
          </p>
        )}
        {ayuda === 'contacto' && (
          <p className="text-sm">
            Si tienes problemas con un viaje, una carga o un pago, habla con el despacho o el administrador. Pueden
            revisar y corregir tus registros desde el panel.
          </p>
        )}
        {ayuda === 'ios' && <PasosInstalarIos />}
      </Modal>
    </div>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-lg font-bold">
        {titulo}
      </h2>
      {children}
    </section>
  )
}
