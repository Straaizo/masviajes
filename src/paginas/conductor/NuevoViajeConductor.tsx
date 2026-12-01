import { Play } from 'lucide-react'
import { useCallback, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { sufijoSinConexion } from '@/componentes/conductor'
import {
  Aviso,
  BarraAccionFija,
  Boton,
  CampoSelect,
  CampoTexto,
  ControlSegmentado,
  EncabezadoPagina,
  Modal,
  notificar,
  Stepper,
} from '@/componentes/ui'
import { CampoDireccion, FormularioCompletarViaje, ResumenRutaEstimada } from '@/componentes/viaje'
import { useDireccionesFrecuentes, useEmpresas, useVehiculoDelDia, useVehiculos } from '@/datos/consultas'
import { calcularRuta } from '@/datos/mapas'
import { crearViaje, ErrorNegocio, iniciarViaje, registrarViajeSinDespacho, type DatosViajeSinDespacho } from '@/datos/repositorio'
import { useRutaEstimada } from '@/hooks/useRutaEstimada'
import { formatearCLP, formatearFecha, formatearPatente } from '@/lib/formato'
import { hoyIso } from '@/lib/periodo'
import { horaDeInstante } from '@/lib/tarifas'
import { validarTelefono } from '@/lib/validaciones'
import { useSesion } from '@/stores/sesion'

type Momento = 'terminado' | 'ahora'

const OPCIONES_MOMENTO = [
  { valor: 'terminado' as const, etiqueta: 'Ya terminó' },
  { valor: 'ahora' as const, etiqueta: 'Empieza ahora' },
]

/** A4 · Registrar viaje sin despacho: "Ya terminó" (formulario completo) o "Empieza ahora" (inicia el viaje). */
export function NuevoViajeConductor() {
  const navegar = useNavigate()
  const [hoy] = useState(() => new Date())
  const [momento, setMomento] = useState<Momento>('terminado')
  const [sucio, setSucio] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const alCambiarSucio = useCallback((s: boolean) => setSucio(s), [])

  async function guardar(datos: DatosViajeSinDespacho) {
    const viaje = await registrarViajeSinDespacho(datos)
    notificar({
      texto: `Viaje registrado · ${viaje.codigo} · ${formatearCLP(viaje.pago_movil ?? 0)}${sufijoSinConexion()}`,
      accion:
        viaje.medio_pago === 'transferencia' && viaje.estado_pago === 'pendiente'
          ? { texto: 'Subir comprobante', alPresionar: () => navegar(`/app/pagos/nuevo?viaje=${viaje.id}`) }
          : undefined,
    })
    navegar('/app')
  }

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Registrar viaje"
        subtitulo={`Sin despacho · ${formatearFecha(hoy)}`}
        volverA={() => (sucio ? setConfirmarSalida(true) : navegar('/app'))}
      />
      {/* Mismo ancho que la columna del formulario (7 de 12 en escritorio) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-x-6">
        <ControlSegmentado
          className="lg:col-span-7"
          etiqueta="¿El viaje ya terminó?"
          opciones={OPCIONES_MOMENTO}
          valor={momento}
          alCambiar={(v) => {
            setMomento(v)
            setSucio(false)
          }}
        />
      </div>
      {momento === 'terminado' ? (
        <FormularioCompletarViaje modo="sin_despacho" alGuardar={guardar} alCambiarSucio={alCambiarSucio} />
      ) : (
        <FormularioEmpiezaAhora alCambiarSucio={alCambiarSucio} />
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
            <Boton variante="peligro-solido" onClick={() => navegar('/app')}>
              Salir
            </Boton>
          </>
        }
      />
    </div>
  )
}

interface DatosAhora {
  nombre: string
  telefono: string
  origen: string
  destino: string
  vehiculoId: string | null
  empresaId: string | null
  pasajeros: number
}

type ErroresAhora = Partial<Record<keyof DatosAhora, string>>

function FormularioEmpiezaAhora({ alCambiarSucio }: { alCambiarSucio: (s: boolean) => void }) {
  const navegar = useNavigate()
  const usuario = useSesion((s) => s.usuario)
  const vehiculos = useVehiculos(true)
  const empresas = useEmpresas(true)
  const vehiculoDelDia = useVehiculoDelDia(usuario?.id)
  const [datos, setDatos] = useState<DatosAhora>({
    nombre: '',
    telefono: '',
    origen: '',
    destino: '',
    vehiculoId: null,
    empresaId: null,
    pasajeros: 1,
  })
  const [errores, setErrores] = useState<ErroresAhora>({})
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const vehiculoId = datos.vehiculoId ?? vehiculoDelDia?.id ?? null
  const direcciones = useDireccionesFrecuentes()
  const ruta = useRutaEstimada(datos.origen, datos.destino)

  function cambiar<K extends keyof DatosAhora>(campo: K, valor: DatosAhora[K]) {
    setDatos((d) => ({ ...d, [campo]: valor }))
    setErrores((e) => ({ ...e, [campo]: undefined }))
    alCambiarSucio(true)
  }

  function validar(): ErroresAhora {
    const e: ErroresAhora = {}
    if (!datos.nombre.trim()) e.nombre = 'Ingresa el nombre del pasajero'
    const tel = validarTelefono(datos.telefono)
    if (tel) e.telefono = 'Revisa el teléfono. Ejemplo: +56 9 1234 5678'
    if (!datos.origen.trim()) e.origen = 'Indica el origen'
    if (!datos.destino.trim()) e.destino = 'Indica el destino'
    if (!vehiculoId) e.vehiculoId = 'Elige el vehículo'
    if (!datos.empresaId) e.empresaId = 'Elige la empresa o «Particular»'
    return e
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setErrorGuardar(null)
    const e = validar()
    setErrores(e)
    const primero = Object.keys(e)[0]
    if (primero) {
      document.getElementById(`ahora-${primero}`)?.focus()
      return
    }
    if (!usuario || !vehiculoId || !datos.empresaId) return
    setGuardando(true)
    try {
      const ahora = new Date()
      const ruta_estimada =
        ruta.estado === 'listo'
          ? ruta.ruta
          : ruta.estado === 'calculando'
            ? await calcularRuta(datos.origen.trim(), datos.destino.trim()).catch(() => null)
            : null
      const viaje = await crearViaje(
        {
          fecha: hoyIso(ahora),
          hora_programada: horaDeInstante(ahora.toISOString()),
          conductor_id: usuario.id,
          vehiculo_id: vehiculoId,
          empresa_id: datos.empresaId,
          nombre_pasajero: datos.nombre,
          telefono_pasajero: datos.telefono,
          pasajeros: datos.pasajeros,
          origen: datos.origen,
          destino: datos.destino,
          ruta_estimada,
        },
        null,
      )
      await iniciarViaje(viaje.id, ahora)
      alCambiarSucio(false)
      notificar({ texto: `Viaje iniciado · ${viaje.codigo}${sufijoSinConexion()}` })
      navegar(`/app/viajes/${viaje.id}/en-curso`)
    } catch (err) {
      setErrorGuardar(err instanceof ErrorNegocio ? err.message : 'No pudimos guardar. Tus datos siguen aquí; intenta de nuevo.')
      setGuardando(false)
    }
  }

  const opcionesVehiculo = (vehiculos ?? []).map((v) => ({
    valor: v.id,
    etiqueta: `${v.marca} ${v.modelo}`,
    detalle: formatearPatente(v.patente),
  }))
  const opcionesEmpresa = (empresas ?? []).map((e) => ({ valor: e.id, etiqueta: e.tipo === 'particular' ? 'Particular' : e.nombre }))
  const cantidadErrores = Object.values(errores).filter(Boolean).length

  return (
    <form noValidate aria-label="Iniciar viaje sin despacho" onSubmit={(e) => void enviar(e)} className="flex max-w-[640px] flex-col gap-6">
      <fieldset className="flex min-w-0 flex-col gap-4">
        <legend className="mb-4 font-titulo text-lg font-bold">Pasajero y ruta</legend>
        <CampoTexto
          id="ahora-nombre"
          etiqueta="Nombre del pasajero"
          placeholder="Ej.: Juan Soto"
          autoComplete="off"
          value={datos.nombre}
          error={errores.nombre}
          onChange={(e) => cambiar('nombre', e.target.value)}
        />
        <CampoSelect
          id="ahora-empresaId"
          etiqueta="Empresa"
          placeholder="Elige la empresa"
          opciones={opcionesEmpresa}
          valor={datos.empresaId}
          alCambiar={(v) => cambiar('empresaId', v)}
          error={errores.empresaId}
        />
        <CampoTexto
          id="ahora-telefono"
          etiqueta="Teléfono"
          opcional
          type="tel"
          inputMode="tel"
          placeholder="+56 9 1234 5678"
          value={datos.telefono}
          error={errores.telefono}
          onChange={(e) => cambiar('telefono', e.target.value)}
        />
        <CampoDireccion
          id="ahora-origen"
          etiqueta="Origen"
          placeholder="Calle y número, comuna"
          valor={datos.origen}
          alCambiar={(x) => cambiar('origen', x)}
          frecuentes={direcciones ?? []}
          error={errores.origen}
        />
        <CampoDireccion
          id="ahora-destino"
          etiqueta="Destino"
          placeholder="¿A dónde?"
          valor={datos.destino}
          alCambiar={(x) => cambiar('destino', x)}
          frecuentes={direcciones ?? []}
          error={errores.destino}
        />
        <ResumenRutaEstimada ruta={ruta} siFalla="Ingresarás los km al terminar el viaje." />
      </fieldset>
      <fieldset className="flex min-w-0 flex-col gap-4">
        <legend className="mb-4 font-titulo text-lg font-bold">Vehículo y pasajeros</legend>
        <CampoSelect
          id="ahora-vehiculoId"
          etiqueta="Vehículo"
          placeholder="Elige el vehículo"
          opciones={opcionesVehiculo}
          valor={vehiculoId}
          alCambiar={(v) => cambiar('vehiculoId', v)}
          error={errores.vehiculoId}
        />
        <Stepper
          etiqueta="N.º de pasajeros"
          min={1}
          max={15}
          etiquetaQuitar="Quitar un pasajero"
          etiquetaAgregar="Agregar un pasajero"
          valor={datos.pasajeros}
          alCambiar={(n) => cambiar('pasajeros', n)}
        />
      </fieldset>
      {cantidadErrores > 0 && (
        <Aviso tono="peligro">{cantidadErrores === 1 ? 'Revisa el campo marcado' : `Revisa los ${cantidadErrores} campos marcados`}</Aviso>
      )}
      {errorGuardar && <Aviso tono="peligro">{errorGuardar}</Aviso>}
      <BarraAccionFija>
        <Boton type="submit" anchoCompleto cargando={guardando} textoCargando="Iniciando…" icono={<Play aria-hidden="true" size={20} strokeWidth={2} />}>
          Iniciar viaje
        </Boton>
      </BarraAccionFija>
    </form>
  )
}
