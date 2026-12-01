import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowUpDown, Ban, Check, Copy } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { CampoPasajero } from '@/componentes/despacho/CampoPasajero'
import { ModalCancelarViaje } from '@/componentes/despacho/ModalCancelarViaje'
import {
  AreaTexto,
  Aviso,
  BarraAccionFija,
  Boton,
  BotonEnlace,
  CampoSelect,
  CampoTexto,
  EncabezadoPagina,
  Modal,
  notificar,
  SelectorChips,
  Stepper,
  Tarjeta,
  clasesEnlaceAccion,
} from '@/componentes/ui'
import { CampoDireccion, InsigniaViaje, ResumenRutaEstimada, RutaViaje } from '@/componentes/viaje'
import {
  useConductores,
  useDireccionesFrecuentes,
  useEmpresasConTarifas,
  usePasajerosFrecuentes,
  useVehiculos,
  useViaje,
  useViajesDelDia,
  type EmpresaConTarifas,
  type PasajeroFrecuente,
  type ViajeDetallado,
} from '@/datos/consultas'
import { calcularRuta } from '@/datos/mapas'
import { crearViaje, editarViaje, ErrorNegocio, rutaDeViaje, type DatosViajeDespacho } from '@/datos/repositorio'
import { useBaseDespacho } from '@/hooks/useBaseDespacho'
import { useConexion } from '@/hooks/useConexion'
import { useRutaEstimada } from '@/hooks/useRutaEstimada'
import { formatearFecha, formatearPatente } from '@/lib/formato'
import { compararCronologico, horaReferencia } from '@/lib/pagos'
import { desplazarFechaIso, diaCorto, fechaDesdeIso, hoyIso, parsearFechaIso } from '@/lib/periodo'
import { elegirTarifa, minutosDelDia, tarifasDisponibles } from '@/lib/tarifas'
import { validarTelefono } from '@/lib/validaciones'
import { useSesion } from '@/stores/sesion'
import type { Usuario, Vehiculo } from '@/tipos/modelo'

const MAXIMO_PASAJEROS = 15
const MAXIMO_NOTAS = 300
/** Minutos alrededor de la hora en que otro viaje del conductor se considera tope. */
const VENTANA_TOPE = 60

const esquema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha'),
  hora: z.string().refine((h) => minutosDelDia(h) !== null, 'Indica la hora'),
  nombre_pasajero: z.string().trim().min(1, 'Ingresa el nombre del pasajero'),
  telefono: z.string().refine((t) => validarTelefono(t) === null, 'Revisa el teléfono. Ejemplo: +56 9 1234 5678'),
  pasajeros: z.number().int().min(1, 'Debe haber al menos 1 pasajero').max(MAXIMO_PASAJEROS, `Máximo ${MAXIMO_PASAJEROS} pasajeros`),
  origen: z.string().trim().min(1, 'Indica el origen'),
  destino: z.string().trim().min(1, 'Indica el destino'),
  empresa_id: z.string().min(1, 'Elige la empresa'),
  /** '' = la sugerida según empresa y pasajeros */
  tarifa_id: z.string(),
  conductor_id: z.string().min(1, 'Elige un conductor'),
  vehiculo_id: z.string().min(1, 'Elige un vehículo'),
  notas: z.string().max(MAXIMO_NOTAS, `Máximo ${MAXIMO_NOTAS} caracteres`),
})

type Valores = z.infer<typeof esquema>
type Campo = keyof Valores

// Orden visual: el foco va al primer campo con error
const ORDEN_CAMPOS: readonly Campo[] = [
  'fecha',
  'hora',
  'nombre_pasajero',
  'telefono',
  'pasajeros',
  'origen',
  'destino',
  'empresa_id',
  'conductor_id',
  'vehiculo_id',
  'notas',
]

type Modo = 'nuevo' | 'editar' | 'duplicar'

function valoresDesde(viaje: ViajeDetallado | null, modo: Modo, fecha: string): Valores {
  return {
    fecha: viaje && modo === 'editar' ? viaje.fecha : fecha,
    hora: viaje?.hora_programada ?? '',
    nombre_pasajero: viaje?.nombre_pasajero ?? '',
    telefono: viaje?.telefono_pasajero ?? '',
    pasajeros: viaje?.pasajeros ?? 1,
    origen: viaje?.origen ?? '',
    destino: viaje?.destino ?? '',
    empresa_id: viaje?.empresa_id ?? '',
    tarifa_id: viaje?.tarifa_id ?? '',
    conductor_id: viaje?.conductor_id ?? '',
    vehiculo_id: viaje?.vehiculo_id ?? '',
    notas: viaje?.notas_despacho ?? '',
  }
}

/**
 * Nuevo / editar / duplicar viaje (spec UX B2). Rutas: `${base}/nuevo`, `?editar=<id>`, `?duplicar=<id>`,
 * `?fecha=YYYY-MM-DD` para precargar el día. El despachador nunca ve montos: la tarifa se muestra solo por nombre.
 */
export function FormularioViaje() {
  const [params] = useSearchParams()
  const idEditar = params.get('editar') ?? undefined
  const idDuplicar = params.get('duplicar') ?? undefined
  const idOrigen = idEditar ?? idDuplicar
  const modo: Modo = idEditar ? 'editar' : idDuplicar ? 'duplicar' : 'nuevo'
  const origen = useViaje(idOrigen)
  const conductores = useConductores(false)
  const vehiculos = useVehiculos()
  const empresas = useEmpresasConTarifas()
  const frecuentes = usePasajerosFrecuentes()
  const base = useBaseDespacho()
  const hoy = hoyIso()
  const fechaParam = params.get('fecha')
  const fechaInicial = modo === 'duplicar' ? desplazarFechaIso(hoy, 1) : parsearFechaIso(fechaParam) ? (fechaParam as string) : hoy

  const titulo = modo === 'editar' ? 'Editar viaje' : modo === 'duplicar' ? 'Duplicar viaje' : 'Nuevo viaje'
  const cargando =
    conductores === undefined || vehiculos === undefined || empresas === undefined || frecuentes === undefined || (idOrigen !== undefined && origen === undefined)

  if (cargando) {
    return (
      <div className="flex flex-col gap-6">
        <EncabezadoPagina titulo={titulo} volverA={base} />
        <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (idOrigen !== undefined && origen === null) {
    return (
      <div className="flex flex-col gap-6">
        <EncabezadoPagina titulo={titulo} volverA={base} />
        <Aviso tono="peligro" titulo="No encontramos el viaje">
          Puede que se haya eliminado. Vuelve al tablero y elige otro.
        </Aviso>
      </div>
    )
  }

  return (
    <FormularioInterno
      key={`${modo}-${idOrigen ?? 'nuevo'}`}
      modo={modo}
      titulo={titulo}
      origen={origen ?? null}
      fechaInicial={fechaInicial}
      conductores={conductores}
      vehiculos={vehiculos}
      empresas={empresas}
      frecuentes={frecuentes}
    />
  )
}

interface PropsInterno {
  modo: Modo
  titulo: string
  origen: ViajeDetallado | null
  fechaInicial: string
  conductores: Usuario[]
  vehiculos: Vehiculo[]
  empresas: EmpresaConTarifas[]
  frecuentes: PasajeroFrecuente[]
}

function FormularioInterno({ modo, titulo, origen, fechaInicial, conductores, vehiculos, empresas, frecuentes }: PropsInterno) {
  const id = useId()
  const idCampo = (c: Campo) => `${id}-${c}`
  const navegar = useNavigate()
  const base = useBaseDespacho()
  const usuario = useSesion((s) => s.usuario)
  const enLinea = useConexion()
  const hoy = hoyIso()
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)
  const [cantidadErrores, setCantidadErrores] = useState(0)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [aCancelar, setACancelar] = useState(false)
  const [cambiandoTarifa, setCambiandoTarifa] = useState(false)

  // Editar: programado = todo; en curso = solo notas y teléfono; completado/cancelado = solo lectura
  const estado = modo === 'editar' ? origen?.estado : 'programado'
  const soloNotas = estado === 'en_curso'
  const bloqueado = estado === 'completado' || estado === 'cancelado'
  const fijo = soloNotas || bloqueado

  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isSubmitted, isDirty },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: valoresDesde(origen, modo, fechaInicial),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    shouldFocusError: false,
  })
  const v = useWatch({ control }) as Valores
  const viajesDelDia = useViajesDelDia(v.fecha || hoy)
  const direcciones = useDireccionesFrecuentes()
  const ruta = useRutaEstimada(v.origen, v.destino, {
    activo: !fijo,
    guardada: origen ? { origen: origen.origen, destino: origen.destino, ruta: rutaDeViaje(origen) } : undefined,
  })

  // Duplicar: aviso una sola vez al abrir
  const avisado = useRef(false)
  useEffect(() => {
    if (modo !== 'duplicar' || avisado.current) return
    avisado.current = true
    notificar({ texto: 'Copia lista, aún sin guardar. Revisa fecha y hora y presiona «Crear viaje».' })
  }, [modo])

  const poner = <C extends Campo>(campo: C, valor: Valores[C]) =>
    setValue(campo, valor as never, { shouldDirty: true, shouldValidate: isSubmitted })

  /* ---------- Opciones y datos derivados ---------- */
  const empresa = empresas.find((e) => e.id === v.empresa_id)
  const nombreEmpresa = (empresaId: string) => {
    const e = empresas.find((x) => x.id === empresaId)
    return e ? (e.tipo === 'particular' ? 'Particular' : e.nombre) : ''
  }
  const opcionesEmpresa = empresas
    .filter((e) => e.activa || e.id === origen?.empresa_id)
    .map((e) => ({ valor: e.id, etiqueta: e.tipo === 'particular' ? 'Particular' : e.nombre }))
  const tarifasEmpresa = empresa ? tarifasDisponibles(empresa.tarifas, empresa.id, v.fecha || hoy) : []
  const sugerida = empresa ? elegirTarifa(empresa.tarifas, { empresa_id: empresa.id, pasajeros: v.pasajeros, fecha: v.fecha || hoy }) : null
  const tarifaElegida = v.tarifa_id ? (empresa?.tarifas.find((t) => t.id === v.tarifa_id) ?? null) : null
  const tarifaMostrada = tarifaElegida ?? sugerida

  const otrosDelDia = (viajesDelDia ?? []).filter((x) => x.id !== (modo === 'editar' ? origen?.id : undefined) && x.estado !== 'cancelado')
  const opcionesConductor = conductores
    .filter((c) => c.activo || c.id === origen?.conductor_id)
    .map((c) => {
      const n = otrosDelDia.filter((x) => x.conductor_id === c.id).length
      return { valor: c.id, etiqueta: c.nombre, detalle: n === 0 ? 'Libre' : `${n} ${n === 1 ? 'viaje' : 'viajes'} ese día` }
    })
  const opcionesVehiculo = vehiculos
    .filter((x) => x.estado === 'activo' || x.id === origen?.vehiculo_id)
    .map((x) => ({ valor: x.id, etiqueta: `${x.marca} ${x.modelo}`, detalle: formatearPatente(x.patente) }))

  const conductor = conductores.find((c) => c.id === v.conductor_id)
  const viajesConductor = otrosDelDia.filter((x) => x.conductor_id === v.conductor_id)
  const minutoElegido = minutosDelDia(v.hora || '')
  const tope =
    minutoElegido === null
      ? undefined
      : viajesConductor.find((x) => {
          if (x.estado !== 'programado' && x.estado !== 'en_curso') return false
          const m = minutosDelDia(x.hora_programada ?? '')
          return m !== null && Math.abs(m - minutoElegido) < VENTANA_TOPE
        })
  const fechaPasada = modo !== 'editar' && !!v.fecha && v.fecha < hoy

  /* ---------- Cambios encadenados ---------- */
  function cambiarConductor(conductorId: string) {
    poner('conductor_id', conductorId)
    const anterior = vehiculos.find((x) => x.conductor_habitual_id === v.conductor_id)
    const habitual = vehiculos.find((x) => x.conductor_habitual_id === conductorId && x.estado === 'activo')
    if (habitual && (!v.vehiculo_id || v.vehiculo_id === anterior?.id)) poner('vehiculo_id', habitual.id)
  }

  function cambiarEmpresa(empresaId: string) {
    poner('empresa_id', empresaId)
    poner('tarifa_id', '')
    setCambiandoTarifa(false)
  }

  function elegirFrecuente(p: PasajeroFrecuente) {
    poner('nombre_pasajero', p.nombre)
    if (p.telefono) poner('telefono', p.telefono)
    if (!getValues('empresa_id') && empresas.some((e) => e.id === p.empresa_id && e.activa)) cambiarEmpresa(p.empresa_id)
  }

  function intercambiarRuta() {
    const { origen: o, destino: d } = getValues()
    poner('origen', d)
    poner('destino', o)
  }

  /* ---------- Guardar ---------- */
  function alInvalido(errores: FieldErrors<Valores>) {
    const campos = ORDEN_CAMPOS.filter((c) => errores[c])
    setCantidadErrores(campos.length)
    const primero = campos[0]
    if (primero) document.getElementById(idCampo(primero))?.focus()
  }

  async function guardar(datos: Valores) {
    setErrorGuardar(null)
    setCantidadErrores(0)
    const sufijo = enLinea ? '' : ' · se sincronizará cuando vuelva la señal'
    try {
      // Si se guarda mientras se calcula la ruta, se espera el resultado (queda en caché)
      const ruta_estimada =
        ruta.estado === 'listo'
          ? ruta.ruta
          : ruta.estado === 'calculando'
            ? await calcularRuta(datos.origen.trim(), datos.destino.trim()).catch(() => null)
            : null
      if (modo === 'editar' && origen) {
        const cambios: Partial<DatosViajeDespacho> = soloNotas
          ? { telefono_pasajero: datos.telefono, notas_despacho: datos.notas }
          : {
              fecha: datos.fecha,
              hora_programada: datos.hora,
              conductor_id: datos.conductor_id,
              vehiculo_id: datos.vehiculo_id,
              empresa_id: datos.empresa_id,
              tarifa_id: datos.tarifa_id || (sugerida?.id ?? null),
              nombre_pasajero: datos.nombre_pasajero,
              telefono_pasajero: datos.telefono,
              pasajeros: datos.pasajeros,
              origen: datos.origen,
              destino: datos.destino,
              notas_despacho: datos.notas,
              ruta_estimada,
            }
        await editarViaje(origen.id, cambios)
        notificar({ texto: `Cambios guardados${sufijo}` })
        navegar(`${base}/viaje/${origen.id}`, { replace: true })
        return
      }
      const viaje = await crearViaje(
        {
          fecha: datos.fecha,
          hora_programada: datos.hora,
          conductor_id: datos.conductor_id,
          vehiculo_id: datos.vehiculo_id,
          empresa_id: datos.empresa_id,
          tarifa_id: datos.tarifa_id || (sugerida?.id ?? null),
          nombre_pasajero: datos.nombre_pasajero,
          telefono_pasajero: datos.telefono,
          pasajeros: datos.pasajeros,
          origen: datos.origen,
          destino: datos.destino,
          notas_despacho: datos.notas,
          ruta_estimada,
        },
        usuario?.id ?? null,
      )
      const nombre = conductores.find((c) => c.id === datos.conductor_id)?.nombre
      notificar({ texto: `Viaje creado · ${viaje.codigo}${nombre ? ` · asignado a ${nombre}` : ''}${sufijo}` })
      navegar(datos.fecha === hoy ? base : `${base}?fecha=${datos.fecha}`)
    } catch (e) {
      console.error('No se pudo guardar el viaje', e)
      setErrorGuardar(e instanceof ErrorNegocio ? e.message : null)
      setCantidadErrores(-1)
    }
  }

  function volver() {
    if (isDirty) setConfirmarSalida(true)
    else navegar(modo === 'editar' && origen ? `${base}/viaje/${origen.id}` : base)
  }

  /* ---------- Vista ---------- */
  const chipsFecha = [
    { valor: hoy, etiqueta: 'Hoy' },
    { valor: desplazarFechaIso(hoy, 1), etiqueta: 'Mañana' },
    { valor: desplazarFechaIso(hoy, 2), etiqueta: diaCorto(fechaDesdeIso(desplazarFechaIso(hoy, 2))) },
  ]

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo={titulo}
        subtitulo={
          origen && modo === 'editar' ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="cifras">{origen.codigo}</span>
              <InsigniaViaje estado={origen.estado} />
            </span>
          ) : origen && modo === 'duplicar' ? (
            `Copia de ${origen.codigo}`
          ) : undefined
        }
        volverA={volver}
        acciones={
          origen && modo === 'editar' ? (
            <>
              <BotonEnlace
                a={`${base}/nuevo?duplicar=${origen.id}`}
                variante="secundario"
                tamano="normal"
                icono={<Copy aria-hidden="true" size={18} strokeWidth={2} />}
              >
                Duplicar
              </BotonEnlace>
              {(origen.estado === 'programado' || origen.estado === 'en_curso') && (
                <Boton
                  variante="peligro"
                  tamano="normal"
                  icono={<Ban aria-hidden="true" size={18} strokeWidth={2} />}
                  onClick={() => setACancelar(true)}
                >
                  Cancelar viaje
                </Boton>
              )}
            </>
          ) : undefined
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,640px)_minmax(0,1fr)] xl:justify-center">
        <form
          noValidate
          onSubmit={handleSubmit(guardar, alInvalido)}
          className="mx-auto flex w-full max-w-[640px] flex-col gap-4 xl:mx-0"
          aria-label={titulo}
        >
          {soloNotas && <Aviso tono="info">El viaje ya empezó. Solo puedes editar las notas y el teléfono.</Aviso>}
          {bloqueado && (
            <Aviso tono="alerta" titulo={estado === 'cancelado' ? 'Este viaje está cancelado' : 'Este viaje ya se completó'}>
              {estado === 'cancelado'
                ? 'Para volver a programarlo, usa «Duplicar».'
                : 'Los datos los registró el conductor. Puedes duplicarlo para un viaje recurrente.'}
            </Aviso>
          )}

          <Seccion titulo="Cuándo">
            <div className="grid grid-cols-2 gap-3">
              <CampoTexto
                id={idCampo('fecha')}
                etiqueta="Fecha"
                type="date"
                disabled={fijo}
                error={errors.fecha?.message}
                {...register('fecha')}
              />
              <CampoTexto
                id={idCampo('hora')}
                etiqueta="Hora"
                type="time"
                disabled={fijo}
                error={errors.hora?.message}
                {...register('hora')}
              />
            </div>
            {!fijo && (
              <SelectorChips
                etiqueta="Atajos de fecha"
                ocultarEtiqueta
                opciones={chipsFecha}
                valor={chipsFecha.some((c) => c.valor === v.fecha) ? v.fecha : null}
                alCambiar={(f) => poner('fecha', f)}
                columnas={3}
              />
            )}
            {fechaPasada && <p className="text-sm font-medium text-alerta">La fecha ya pasó. ¿Es un viaje atrasado?</p>}
          </Seccion>

          <Seccion titulo="Pasajero">
            <Controller
              control={control}
              name="nombre_pasajero"
              render={({ field }) => (
                <CampoPasajero
                  id={idCampo('nombre_pasajero')}
                  ref={field.ref}
                  valor={field.value}
                  alCambiar={field.onChange}
                  onBlur={field.onBlur}
                  alElegir={elegirFrecuente}
                  frecuentes={frecuentes}
                  nombreEmpresa={nombreEmpresa}
                  error={errors.nombre_pasajero?.message}
                  deshabilitado={fijo}
                />
              )}
            />
            <CampoTexto
              id={idCampo('telefono')}
              etiqueta="Teléfono"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="+56 9 1234 5678"
              opcional
              disabled={bloqueado}
              error={errors.telefono?.message}
              {...register('telefono')}
            />
            <Controller
              control={control}
              name="pasajeros"
              render={({ field }) => (
                <Stepper
                  id={idCampo('pasajeros')}
                  ref={field.ref}
                  etiqueta="N.º de pasajeros"
                  valor={field.value}
                  alCambiar={field.onChange}
                  onBlur={field.onBlur}
                  min={1}
                  max={MAXIMO_PASAJEROS}
                  etiquetaQuitar="Quitar un pasajero"
                  etiquetaAgregar="Agregar un pasajero"
                  deshabilitado={fijo}
                  error={errors.pasajeros?.message}
                />
              )}
            />
          </Seccion>

          <Seccion titulo="Ruta">
            <div className="flex items-start gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                {(['origen', 'destino'] as const).map((campo) => (
                  <Controller
                    key={campo}
                    control={control}
                    name={campo}
                    render={({ field }) => (
                      <CampoDireccion
                        id={idCampo(campo)}
                        ref={field.ref}
                        etiqueta={campo === 'origen' ? 'Origen' : 'Destino'}
                        placeholder={campo === 'origen' ? 'Calle y número, comuna' : '¿A dónde va?'}
                        valor={field.value}
                        alCambiar={(x) => poner(campo, x)}
                        onBlur={field.onBlur}
                        frecuentes={direcciones ?? []}
                        deshabilitado={fijo}
                        error={errors[campo]?.message}
                      />
                    )}
                  />
                ))}
              </div>
              {!fijo && (
                <Boton
                  soloIcono
                  variante="secundario"
                  aria-label="Intercambiar origen y destino"
                  icono={<ArrowUpDown aria-hidden="true" size={20} strokeWidth={2} />}
                  onClick={intercambiarRuta}
                  className="mt-[52px]"
                />
              )}
            </div>
            <ResumenRutaEstimada ruta={ruta} />
            <CampoSelect
              id={idCampo('empresa_id')}
              etiqueta="Empresa"
              placeholder="Elige la empresa o «Particular»"
              opciones={opcionesEmpresa}
              valor={v.empresa_id || null}
              alCambiar={cambiarEmpresa}
              deshabilitado={fijo}
              error={errors.empresa_id?.message}
            />
            {empresa && (
              <div className="flex flex-col gap-3">
                <p className="flex flex-wrap items-center gap-x-2 text-sm text-texto-2">
                  {tarifaMostrada ? (
                    <span>
                      {tarifaElegida ? 'Tarifa elegida' : 'Tarifa sugerida'}:{' '}
                      <span className="font-semibold text-texto">{tarifaMostrada.nombre}</span>
                    </span>
                  ) : (
                    <span>Sin tarifa: el conductor ingresará el monto a mano.</span>
                  )}
                  {!fijo && tarifasEmpresa.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setCambiandoTarifa((c) => !c)}
                      aria-expanded={cambiandoTarifa}
                      className={clasesEnlaceAccion}
                    >
                      {cambiandoTarifa ? 'Listo' : 'Cambiar'}
                    </button>
                  )}
                </p>
                {cambiandoTarifa && (
                  <CampoSelect
                    etiqueta="Tarifa"
                    opciones={[
                      { valor: '', etiqueta: 'Sugerida automáticamente', detalle: sugerida?.nombre },
                      ...tarifasEmpresa.map((t) => ({ valor: t.id, etiqueta: t.nombre })),
                    ]}
                    valor={v.tarifa_id}
                    alCambiar={(t) => poner('tarifa_id', t)}
                  />
                )}
              </div>
            )}
          </Seccion>

          <Seccion titulo="Asignación">
            <div className="grid gap-3 sm:grid-cols-2">
              <CampoSelect
                id={idCampo('conductor_id')}
                etiqueta="Conductor"
                placeholder="Elige un conductor"
                opciones={opcionesConductor}
                valor={v.conductor_id || null}
                alCambiar={cambiarConductor}
                deshabilitado={fijo}
                error={errors.conductor_id?.message}
              />
              <CampoSelect
                id={idCampo('vehiculo_id')}
                etiqueta="Vehículo"
                placeholder="Elige un vehículo"
                opciones={opcionesVehiculo}
                valor={v.vehiculo_id || null}
                alCambiar={(x) => poner('vehiculo_id', x)}
                deshabilitado={fijo}
                error={errors.vehiculo_id?.message}
              />
            </div>
            {tope && conductor && !fijo && (
              <p className="text-sm font-medium text-alerta">
                {conductor.nombre.split(' ')[0]} tiene un viaje a las {tope.hora_programada} ({tope.codigo}).
              </p>
            )}
            <AreaTexto
              id={idCampo('notas')}
              etiqueta="Notas para el conductor"
              opcional
              placeholder="Ej.: maleta grande, esperar en recepción"
              maximo={MAXIMO_NOTAS}
              rows={3}
              disabled={bloqueado}
              error={errors.notas?.message}
              {...register('notas')}
            />
          </Seccion>

          {cantidadErrores > 0 && (
            <Aviso tono="peligro">
              {cantidadErrores === 1 ? 'Revisa el campo marcado' : `Revisa los ${cantidadErrores} campos marcados`}
            </Aviso>
          )}
          {cantidadErrores === -1 && (
            <Aviso tono="peligro" titulo="No pudimos guardar. Tus datos siguen aquí; intenta de nuevo.">
              {errorGuardar ?? undefined}
            </Aviso>
          )}

          {!bloqueado && (
            <BarraAccionFija>
              {modo === 'editar' && (
                <Boton variante="secundario" onClick={volver}>
                  Volver
                </Boton>
              )}
              <Boton
                type="submit"
                cargando={isSubmitting}
                textoCargando="Guardando…"
                icono={<Check aria-hidden="true" size={20} strokeWidth={2} />}
              >
                {modo === 'editar' ? 'Guardar cambios' : 'Crear viaje'}
              </Boton>
            </BarraAccionFija>
          )}
        </form>

        <DiaConductor conductor={conductor} fecha={v.fecha || hoy} viajes={viajesConductor} />
      </div>

      <Modal
        abierto={confirmarSalida}
        alCerrar={() => setConfirmarSalida(false)}
        titulo="¿Salir sin guardar?"
        descripcion="Se perderán los datos ingresados."
        tamano="confirmacion"
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" onClick={() => setConfirmarSalida(false)}>
              Seguir aquí
            </Boton>
            <Boton
              variante="peligro-solido"
              tamano="normal"
              onClick={() => navegar(modo === 'editar' && origen ? `${base}/viaje/${origen.id}` : base)}
            >
              Salir
            </Boton>
          </>
        }
      />
      <ModalCancelarViaje
        viaje={aCancelar && origen ? origen : null}
        alCerrar={() => setACancelar(false)}
        alCancelado={() => navegar(`${base}/viaje/${origen?.id ?? ''}`, { replace: true })}
      />
    </div>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Tarjeta className="flex flex-col gap-4 p-4 sm:p-6">
      <h2 className="text-lg font-bold">{titulo}</h2>
      {children}
    </Tarjeta>
  )
}

/** Panel "Día de {conductor}" (≥ xl): viajes del conductor ese día, para no topar horarios. */
function DiaConductor({ conductor, fecha, viajes }: { conductor?: Usuario; fecha: string; viajes: ViajeDetallado[] }) {
  const ordenados = useMemo(() => [...viajes].sort(compararCronologico), [viajes])
  return (
    <aside aria-labelledby="dia-conductor" className="hidden xl:sticky xl:top-24 xl:block xl:max-w-[400px]">
      <Tarjeta className="flex flex-col gap-3 p-5">
        <h2 id="dia-conductor" className="text-lg font-bold">
          {conductor ? `Día de ${conductor.nombre}` : 'Día del conductor'}
        </h2>
        <p className="text-sm text-texto-2">{formatearFecha(fechaDesdeIso(fecha))}</p>
        {!conductor ? (
          <p className="text-sm text-texto-2">Elige un conductor para ver sus viajes de ese día.</p>
        ) : ordenados.length === 0 ? (
          <p className="text-sm text-texto-2">Sin otros viajes ese día.</p>
        ) : (
          <ul className="divide-y divide-borde">
            {ordenados.map((x) => (
              <li key={x.id} className="flex flex-col gap-1 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="cifras font-bold text-primario">{horaReferencia(x) || '—'}</span>
                  <InsigniaViaje estado={x.estado} />
                </div>
                <span className="truncate text-sm font-medium">{x.nombre_pasajero}</span>
                <RutaViaje origen={x.origen} destino={x.destino} compacta className="text-texto-2" />
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </aside>
  )
}
