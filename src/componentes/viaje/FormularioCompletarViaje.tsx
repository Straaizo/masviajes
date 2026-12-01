import { zodResolver } from '@hookform/resolvers/zod'
import { Check } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form'
import { z } from 'zod'
import {
  AreaTexto,
  Aviso,
  BarraAccionFija,
  Boton,
  CampoNumero,
  CampoSelect,
  CampoTexto,
  notificar,
  SelectorChips,
  Stepper,
} from '@/componentes/ui'
import {
  usePasajerosFrecuentes,
  useConfiguracion,
  useDireccionesFrecuentes,
  useEmpresas,
  useTarifas,
  useVehiculoDelDia,
  useVehiculos,
  type PasajeroFrecuente,
} from '@/datos/consultas'
import {
  ErrorNegocio,
  horasPrecargadas,
  rutaDeViaje,
  type DatosCompletarViaje,
  type DatosViajeSinDespacho,
} from '@/datos/repositorio'
import { useRutaEstimada } from '@/hooks/useRutaEstimada'
import { cn } from '@/lib/cn'
import { ETIQUETAS_MEDIO_PAGO } from '@/lib/etiquetas'
import { formatearCLP, formatearKm, formatearPatente } from '@/lib/formato'
import { kmCorregidos } from '@/lib/rutas'
import { hoyIso } from '@/lib/periodo'
import {
  calcularCobroViaje,
  elegirTarifa,
  generarComentario,
  horaDeInstante,
  minutosDelDia,
  minutosEntreHoras,
  montoPasajero,
  tarifaCubrePasajeros,
  tarifasDisponibles,
} from '@/lib/tarifas'
import { normalizar } from '@/lib/texto'
import { validarCompletarViaje, validarMontoPesos } from '@/lib/validaciones'
import { useSesion } from '@/stores/sesion'
import type { Configuracion, Empresa, MedioPago, Tarifa, Vehiculo, Viaje } from '@/tipos/modelo'
import { CampoDireccion } from './CampoDireccion'
import { detalleTarifa, formatearDuracion } from './calculo'
import { ResumenRutaEstimada } from './ResumenRutaEstimada'
import { TarjetaCalculoViaje } from './TarjetaCalculoViaje'

export type ModoFormularioViaje = 'completar' | 'sin_despacho' | 'editar_admin'

interface PropsComunes {
  /** Texto del botón (default "Guardar viaje"; en editar_admin "Guardar cambios") */
  textoGuardar?: string
  /** Avisa cuando el formulario pasa a tener (o deja de tener) cambios sin guardar */
  alCambiarSucio?: (sucio: boolean) => void
  /** Motivo por el que no se puede editar (p. ej. liquidación cerrada): Aviso alerta y formulario deshabilitado */
  bloqueado?: string
  /** Instante de referencia para horas y fecha precargadas (default: ahora) */
  ahora?: Date
  className?: string
}

export type FormularioCompletarViajeProps = PropsComunes &
  (
    | {
        /** completar: A3 (conductor) · editar_admin: C3 (recalcula un viaje, también ya completado) */
        modo: 'completar' | 'editar_admin'
        viaje: Viaje
        /** Llamar a `completarViaje(viaje.id, datos)`. Lanza ErrorNegocio → se muestra en un Aviso */
        alGuardar: (datos: DatosCompletarViaje) => Promise<void>
        conductorId?: undefined
      }
    | {
        /** A4: viaje registrado por el conductor, ya terminado */
        modo: 'sin_despacho'
        viaje?: undefined
        /** Conductor que registra (default: usuario de la sesión) */
        conductorId?: string
        /** Llamar a `registrarViajeSinDespacho(datos)`. Lanza ErrorNegocio → se muestra en un Aviso */
        alGuardar: (datos: DatosViajeSinDespacho) => Promise<void>
      }
  )

const MEDIOS: readonly { valor: MedioPago; etiqueta: string }[] = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'pendiente', etiqueta: 'Pendiente' },
]

const AYUDA_MEDIO: Record<MedioPago, string> = {
  efectivo: 'Efectivo marca el viaje como pagado.',
  transferencia: 'Quedará pendiente hasta que se registre el pago.',
  pendiente: 'El cliente pagará después.',
}

const MAX_PASAJEROS = 15
const MAX_COMENTARIO = 200
const MINUTOS_AVISO = 5 * 60
const KM_AVISO = 500
const ERROR_GENERICO = 'No pudimos guardar. Tus datos siguen aquí; intenta de nuevo.'

const esquemaBase = z.object({
  hora_inicio: z.string(),
  hora_termino: z.string(),
  km: z.number().nullable(),
  peaje: z.number().nullable(),
  estacionamiento: z.number().nullable(),
  pasajeros: z.number(),
  empresa_id: z.string().nullable(),
  tarifa_id: z.string().nullable(),
  medio_pago: z.enum(['efectivo', 'transferencia', 'pendiente']).nullable(),
  comentario: z.string(),
  comentario_auto: z.boolean(),
  editando_manual: z.boolean(),
  pago_movil_manual: z.number().nullable(),
  valor_manual: z.number().nullable(),
  fecha: z.string(),
  vehiculo_id: z.string().nullable(),
  nombre_pasajero: z.string(),
  telefono_pasajero: z.string(),
  origen: z.string(),
  destino: z.string(),
})

type Valores = z.infer<typeof esquemaBase>
type Campo = keyof Valores

/** Orden visual de los campos (foco al primer error). */
const ORDEN_CAMPOS: readonly Campo[] = [
  'nombre_pasajero',
  'telefono_pasajero',
  'origen',
  'destino',
  'vehiculo_id',
  'fecha',
  'hora_inicio',
  'hora_termino',
  'km',
  'peaje',
  'estacionamiento',
  'pasajeros',
  'empresa_id',
  'tarifa_id',
  'pago_movil_manual',
  'valor_manual',
  'medio_pago',
  'comentario',
]

/** Sin tarifa o con pasajero fuera de la lista de una tarifa fija, el Pago Móvil se ingresa a mano. */
function manualObligatorio(tarifa: Tarifa | null, nombrePasajero: string): boolean {
  return tarifa === null || (tarifa.modelo === 'fija_pasajero' && montoPasajero(tarifa, nombrePasajero) === null)
}

function crearEsquema(modo: ModoFormularioViaje, tarifas: readonly Tarifa[], hoy: string) {
  return esquemaBase.superRefine((d, ctx) => {
    const poner = (campo: Campo, mensaje: string | null | undefined) => {
      if (mensaje) ctx.addIssue({ code: 'custom', path: [campo], message: mensaje })
    }
    const tarifa = d.tarifa_id ? (tarifas.find((t) => t.id === d.tarifa_id) ?? null) : null
    const errores = validarCompletarViaje({
      hora_inicio: d.hora_inicio,
      hora_termino: d.hora_termino,
      km: d.km,
      peaje: d.peaje,
      estacionamiento: d.estacionamiento,
      pasajeros: d.pasajeros,
      medio_pago: d.medio_pago,
      telefono_pasajero: modo === 'completar' ? undefined : d.telefono_pasajero,
      requiere_monto_manual: d.editando_manual || manualObligatorio(tarifa, d.nombre_pasajero),
      pago_movil_manual: d.pago_movil_manual,
    })
    for (const [campo, mensaje] of Object.entries(errores)) poner(campo as Campo, mensaje)
    if (d.pasajeros > MAX_PASAJEROS) poner('pasajeros', `Máximo ${MAX_PASAJEROS} pasajeros`)
    if (!d.empresa_id) poner('empresa_id', 'Elige la empresa o «Particular»')
    if (d.editando_manual) poner('valor_manual', validarMontoPesos(d.valor_manual, 'la comisión'))
    if (!d.comentario_auto && d.comentario.length > MAX_COMENTARIO) poner('comentario', `Máximo ${MAX_COMENTARIO} caracteres`)
    if (modo !== 'completar') {
      if (!d.nombre_pasajero.trim()) poner('nombre_pasajero', 'Ingresa el nombre del pasajero')
      if (!d.origen.trim()) poner('origen', 'Indica el origen')
      if (!d.destino.trim()) poner('destino', 'Indica el destino')
      if (!d.vehiculo_id) poner('vehiculo_id', 'Elige el vehículo')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) poner('fecha', 'Ingresa la fecha del viaje')
      else if (d.fecha > hoy) poner('fecha', 'La fecha no puede ser posterior a hoy')
    }
  })
}

/** Medio de pago sugerido: Efectivo para particulares, Pendiente para empresas con contrato. */
function medioSugerido(empresa: Empresa | undefined): MedioPago | null {
  if (!empresa) return null
  return empresa.tipo === 'particular' ? 'efectivo' : 'pendiente'
}

/** Hora de inicio precargada al registrar un viaje ya terminado: 30 min antes de ahora (múltiplo de 5). */
function inicioSugerido(ahora: Date): string {
  const minutos = Math.max(0, Math.floor((ahora.getHours() * 60 + ahora.getMinutes() - 30) / 5) * 5)
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`
}

function valoresIniciales(
  modo: ModoFormularioViaje,
  viaje: Viaje | undefined,
  ahora: Date,
  vehiculoDelDia: Vehiculo | null,
  empresas: readonly Empresa[],
): Valores {
  if (!viaje) {
    return {
      hora_inicio: inicioSugerido(ahora),
      hora_termino: horaDeInstante(ahora.toISOString()),
      km: null,
      peaje: null,
      estacionamiento: null,
      pasajeros: 1,
      empresa_id: null,
      tarifa_id: null,
      medio_pago: null,
      comentario: '',
      comentario_auto: true,
      editando_manual: false,
      pago_movil_manual: null,
      valor_manual: null,
      fecha: hoyIso(ahora),
      vehiculo_id: vehiculoDelDia?.id ?? null,
      nombre_pasajero: '',
      telefono_pasajero: '',
      origen: '',
      destino: '',
    }
  }
  const editar = modo === 'editar_admin'
  const completado = viaje.estado === 'completado'
  const generado = generarComentario(viaje.origen, viaje.destino, viaje.pasajeros)
  const conservarComentario = completado && viaje.comentario !== '' && viaje.comentario !== generado
  return {
    ...horasPrecargadas(viaje, ahora),
    km: viaje.km,
    peaje: editar || viaje.peaje > 0 ? viaje.peaje : null,
    estacionamiento: editar || viaje.estacionamiento > 0 ? viaje.estacionamiento : null,
    pasajeros: viaje.pasajeros,
    empresa_id: viaje.empresa_id,
    tarifa_id: viaje.tarifa_id,
    medio_pago: editar || completado ? viaje.medio_pago : medioSugerido(empresas.find((e) => e.id === viaje.empresa_id)),
    comentario: conservarComentario ? viaje.comentario : '',
    comentario_auto: !conservarComentario,
    editando_manual: completado && (viaje.monto_manual || viaje.valor_manual),
    pago_movil_manual: completado && viaje.monto_manual ? viaje.pago_movil : null,
    valor_manual: completado && viaje.valor_manual ? viaje.valor : null,
    fecha: viaje.fecha,
    vehiculo_id: viaje.vehiculo_id,
    nombre_pasajero: viaje.nombre_pasajero,
    telefono_pasajero: viaje.telefono_pasajero,
    origen: viaje.origen,
    destino: viaje.destino,
  }
}

/**
 * Formulario único de A3 (Completar viaje), A4 (Nuevo viaje sin despacho) y C3 (edición admin):
 * horas, recorrido, pasajeros, empresa/tarifa, cálculo en vivo (TarjetaCalculoViaje), medio de pago y comentario.
 * No navega ni muestra toasts: eso lo hace la pantalla en `alGuardar`.
 */
export function FormularioCompletarViaje(props: FormularioCompletarViajeProps) {
  const usuarioId = useSesion((s) => s.usuario?.id)
  const conductorId = props.modo === 'sin_despacho' ? (props.conductorId ?? usuarioId) : undefined
  const conDatosPasajero = props.modo !== 'completar'
  const config = useConfiguracion()
  const empresas = useEmpresas()
  const tarifas = useTarifas()
  const vehiculos = useVehiculos()
  const frecuentes = usePasajerosFrecuentes()
  const vehiculoDelDia = useVehiculoDelDia(props.modo === 'sin_despacho' ? conductorId : undefined)

  const listo =
    config !== undefined &&
    empresas !== undefined &&
    tarifas !== undefined &&
    (!conDatosPasajero || vehiculos !== undefined) &&
    (props.modo !== 'sin_despacho' || (frecuentes !== undefined && vehiculoDelDia !== undefined))

  if (!listo) return <EsqueletoFormulario />
  return (
    <FormularioInterno
      {...props}
      idConductor={conductorId}
      config={config}
      empresas={empresas}
      tarifas={tarifas}
      vehiculos={vehiculos ?? []}
      frecuentes={frecuentes ?? []}
      vehiculoDelDia={vehiculoDelDia ?? null}
    />
  )
}

interface DatosCargados {
  /** sin_despacho: conductor que registra */
  idConductor: string | undefined
  config: Configuracion
  empresas: Empresa[]
  tarifas: Tarifa[]
  vehiculos: Vehiculo[]
  frecuentes: PasajeroFrecuente[]
  vehiculoDelDia: Vehiculo | null
}

function FormularioInterno(props: FormularioCompletarViajeProps & DatosCargados) {
  const { modo, viaje, config, empresas, tarifas, vehiculos, frecuentes, vehiculoDelDia, bloqueado, alCambiarSucio, className } = props
  const id = useId()
  const idCampo = (c: Campo) => `${id}-${c}`
  const [ahora] = useState(() => props.ahora ?? new Date())
  const hoy = hoyIso(ahora)
  const conDatosPasajero = modo !== 'completar'
  const rol = modo === 'editar_admin' ? 'admin' : 'conductor'
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)
  // Mientras el usuario no elija el medio de pago, se sugiere según la empresa
  const [medioElegido, setMedioElegido] = useState(modo === 'editar_admin' || viaje?.estado === 'completado')

  const esquema = useMemo(() => crearEsquema(modo, tarifas, hoy), [modo, tarifas, hoy])
  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isSubmitted, isDirty },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: valoresIniciales(modo, viaje, ahora, vehiculoDelDia, empresas),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    shouldFocusError: false,
  })
  const v = useWatch({ control }) as Valores

  useEffect(() => {
    alCambiarSucio?.(isDirty)
  }, [isDirty, alCambiarSucio])

  const poner = <C extends Campo>(campo: C, valor: Valores[C]) =>
    setValue(campo, valor as never, { shouldDirty: true, shouldValidate: isSubmitted })

  /* ---------- Ruta estimada: precarga los km ---------- */
  const direcciones = useDireccionesFrecuentes()
  // Viajes ya completados sin estimación (anteriores a esta función): solo se estima si cambian las direcciones
  const sinEstimacionPrevia = viaje?.estado === 'completado' && rutaDeViaje(viaje) === null
  const cambioDirecciones = !!viaje && (v.origen.trim() !== viaje.origen || v.destino.trim() !== viaje.destino)
  const ruta = useRutaEstimada(v.origen, v.destino, {
    activo: !bloqueado && (!sinEstimacionPrevia || cambioDirecciones),
    guardada: viaje ? { origen: viaje.origen, destino: viaje.destino, ruta: rutaDeViaje(viaje) } : undefined,
  })
  const rutaLista = ruta.estado === 'listo' ? ruta.ruta : null
  const kmRuta = rutaLista?.km ?? null
  // Último valor puesto automáticamente: si el usuario no lo tocó, se actualiza con la nueva ruta
  const kmAutomatico = useRef<number | null>(null)
  useEffect(() => {
    if (kmRuta === null || bloqueado) return
    const actual = getValues('km')
    if (actual !== null && actual !== kmAutomatico.current) return
    kmAutomatico.current = kmRuta
    setValue('km', kmRuta, { shouldValidate: isSubmitted })
  }, [kmRuta, bloqueado, getValues, setValue, isSubmitted])

  /* ---------- Cálculo en vivo ---------- */
  const tarifasPorId = useMemo(() => new Map(tarifas.map((t) => [t.id, t])), [tarifas])
  const tarifa = v.tarifa_id ? (tarifasPorId.get(v.tarifa_id) ?? null) : null
  const horasValidas = minutosDelDia(v.hora_inicio) !== null && minutosDelDia(v.hora_termino) !== null
  const minutos = horasValidas ? minutosEntreHoras(v.hora_inicio, v.hora_termino) : null
  const cruzaMedianoche = horasValidas && (minutosDelDia(v.hora_termino) ?? 0) < (minutosDelDia(v.hora_inicio) ?? 0)
  const fechaViaje = conDatosPasajero ? v.fecha : (viaje?.fecha ?? hoy)
  const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes()
  // Aviso (no bloquea): término posterior a la hora actual en un viaje de hoy
  const terminoFuturo =
    fechaViaje === hoy && !cruzaMedianoche && (minutosDelDia(v.hora_termino) ?? 0) > minutosAhora + 5
  const forzado = manualObligatorio(tarifa, v.nombre_pasajero)
  const usarManual = forzado || v.editando_manual
  const calculo = calcularCobroViaje({
    tarifa,
    config,
    km: v.km ?? 0,
    minutos: minutos ?? 0,
    peaje: v.peaje ?? 0,
    estacionamiento: v.estacionamiento ?? 0,
    nombre_pasajero: v.nombre_pasajero,
    pago_movil_manual: usarManual ? v.pago_movil_manual : null,
    valor_manual: v.editando_manual ? v.valor_manual : null,
  })
  const comentarioGenerado = generarComentario(v.origen, v.destino, v.pasajeros)
  const comentarioMostrado = v.comentario_auto ? comentarioGenerado : v.comentario

  /* ---------- Opciones ---------- */
  const opcionesEmpresa = empresas
    .filter((e) => e.activa || e.id === viaje?.empresa_id)
    .map((e) => ({ valor: e.id, etiqueta: e.tipo === 'particular' ? 'Particular' : e.nombre }))
  const tarifasEmpresa = v.empresa_id ? tarifasDisponibles(tarifas, v.empresa_id, v.fecha || hoy) : []
  if (viaje?.tarifa_id && viaje.empresa_id === v.empresa_id && !tarifasEmpresa.some((t) => t.id === viaje.tarifa_id)) {
    const actual = tarifasPorId.get(viaje.tarifa_id)
    if (actual) tarifasEmpresa.push(actual)
  }
  const opcionesTarifa = tarifasEmpresa.map((t) => ({
    valor: t.id,
    etiqueta: `${t.nombre} · ${t.modelo === 'variable' ? 'Variable' : 'Fija por pasajero'}`,
    detalle: detalleTarifa(t),
  }))
  const opcionesVehiculo = vehiculos
    .filter((x) => x.estado === 'activo' || x.id === viaje?.vehiculo_id)
    .map((x) => ({ valor: x.id, etiqueta: `${x.marca} ${x.modelo}`, detalle: formatearPatente(x.patente) }))
  const nombreEmpresa = (empresaId: string) => {
    const e = empresas.find((x) => x.id === empresaId)
    return e ? (e.tipo === 'particular' ? 'Particular' : e.nombre) : ''
  }

  /* ---------- Cambios con efecto en la tarifa ---------- */
  function cambiarEmpresa(empresaId: string) {
    poner('empresa_id', empresaId)
    if (!medioElegido) poner('medio_pago', medioSugerido(empresas.find((e) => e.id === empresaId)))
    poner('tarifa_id', elegirTarifa(tarifas, { empresa_id: empresaId, pasajeros: v.pasajeros, fecha: v.fecha || hoy })?.id ?? null)
  }

  function cambiarPasajeros(n: number) {
    poner('pasajeros', n)
    if (!v.empresa_id || (tarifa && tarifaCubrePasajeros(tarifa, n))) return
    const nueva = elegirTarifa(tarifas, { empresa_id: v.empresa_id, pasajeros: n, fecha: v.fecha || hoy })
    if (nueva && nueva.id !== v.tarifa_id) {
      poner('tarifa_id', nueva.id)
      notificar({ texto: `Cambiamos la tarifa a «${nueva.nombre}»` })
    }
  }

  function elegirFrecuente(p: PasajeroFrecuente) {
    poner('nombre_pasajero', p.nombre)
    if (p.telefono) poner('telefono_pasajero', p.telefono)
    if (empresas.some((e) => e.id === p.empresa_id && e.activa)) cambiarEmpresa(p.empresa_id)
  }

  /* ---------- Envío ---------- */
  function enfocarPrimerError(errores: FieldErrors<Valores>) {
    const campo = ORDEN_CAMPOS.find((c) => errores[c])
    if (!campo) return
    const el = document.getElementById(idCampo(campo))
    const destino = el?.matches('input, textarea, button, select')
      ? el
      : el?.querySelector<HTMLElement>('[tabindex="0"], input, textarea, button')
    destino?.focus()
  }

  async function enviar(d: Valores) {
    setErrorGuardar(null)
    const t = d.tarifa_id ? (tarifasPorId.get(d.tarifa_id) ?? null) : null
    const manualEnvio = d.editando_manual || manualObligatorio(t, d.nombre_pasajero)
    const comun: DatosCompletarViaje = {
      hora_inicio: d.hora_inicio,
      hora_termino: d.hora_termino,
      km: d.km ?? 0,
      peaje: d.peaje ?? 0,
      estacionamiento: d.estacionamiento ?? 0,
      pasajeros: d.pasajeros,
      empresa_id: d.empresa_id ?? '',
      tarifa_id: t?.id ?? null,
      medio_pago: d.medio_pago ?? 'pendiente',
      comentario: (d.comentario_auto ? '' : d.comentario).trim() || null,
      pago_movil_manual: manualEnvio ? d.pago_movil_manual : null,
      valor_manual: d.editando_manual ? d.valor_manual : null,
      // Calculando: se conserva la estimación anterior; sin ruta posible: se borra
      ruta_estimada: rutaLista ?? (ruta.estado === 'calculando' || (sinEstimacionPrevia && !cambioDirecciones) ? undefined : null),
    }
    const pasajeroYRuta = {
      fecha: d.fecha,
      vehiculo_id: d.vehiculo_id ?? '',
      nombre_pasajero: d.nombre_pasajero.trim(),
      telefono_pasajero: d.telefono_pasajero.trim(),
      origen: d.origen.trim(),
      destino: d.destino.trim(),
    }
    try {
      if (props.modo === 'sin_despacho') {
        await props.alGuardar({ ...comun, ...pasajeroYRuta, conductor_id: props.idConductor ?? '' })
      } else if (props.modo === 'editar_admin') {
        await props.alGuardar({ ...comun, ...pasajeroYRuta })
      } else {
        await props.alGuardar(comun)
      }
    } catch (e) {
      setErrorGuardar(e instanceof ErrorNegocio ? e.message : ERROR_GENERICO)
    }
  }

  const cantidadErrores = Object.keys(errors).length
  const avisos = (
    <>
      {isSubmitted && cantidadErrores > 0 && (
        <Aviso tono="peligro">
          {cantidadErrores === 1 ? 'Revisa el campo marcado' : `Revisa los ${cantidadErrores} campos marcados`}
        </Aviso>
      )}
      {errorGuardar && <Aviso tono="peligro">{errorGuardar}</Aviso>}
    </>
  )

  /* ---------- Pasajeros frecuentes ---------- */
  const buscado = normalizar(v.nombre_pasajero)
  const sugerencias =
    modo === 'sin_despacho' && buscado
      ? frecuentes.filter((p) => normalizar(p.nombre).includes(buscado) && normalizar(p.nombre) !== buscado).slice(0, 4)
      : []

  // Misma regla que la tarjeta de cálculo: sin km o minutos (y sin monto manual) aún no hay Pago Móvil
  const resumenIncompleto =
    !calculo.monto_manual && tarifa !== null && (minutos === null || (tarifa.modelo === 'variable' && v.km === null))
  const pagoMovilResumen = v.empresa_id && !resumenIncompleto ? calculo.pago_movil : null
  // Al registrar sin despacho, la empresa va justo después del pasajero (define tarifa y medio de pago)
  const empresaConPasajero = modo === 'sin_despacho'
  const campoEmpresa = (
    <CampoSelect
      id={idCampo('empresa_id')}
      etiqueta="Empresa"
      placeholder="Elige la empresa"
      opciones={opcionesEmpresa}
      valor={v.empresa_id}
      alCambiar={cambiarEmpresa}
      error={errors.empresa_id?.message}
    />
  )

  return (
    <form
      noValidate
      aria-label={modo === 'editar_admin' ? 'Editar viaje' : modo === 'sin_despacho' ? 'Registrar viaje' : 'Completar viaje'}
      onSubmit={handleSubmit(enviar, enfocarPrimerError)}
      className={cn('flex flex-col gap-6', className)}
    >
      {bloqueado && <Aviso tono="alerta">{bloqueado}</Aviso>}
      <fieldset disabled={!!bloqueado} className="contents">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-x-6 lg:gap-y-0">
          {/* Columna izquierda (arriba en móvil) */}
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 lg:row-start-1 lg:rounded-t-tarjeta lg:border lg:border-b-0 lg:border-borde lg:bg-superficie lg:p-6 lg:pb-0">
            {conDatosPasajero && (
              <Grupo titulo="Pasajero y ruta">
                <div className="flex flex-col gap-2">
                  <CampoTexto
                    id={idCampo('nombre_pasajero')}
                    etiqueta="Nombre del pasajero"
                    placeholder="Ej.: Juan Soto"
                    autoComplete="off"
                    enterKeyHint="next"
                    error={errors.nombre_pasajero?.message}
                    {...register('nombre_pasajero')}
                  />
                  {sugerencias.length > 0 && (
                    <div className="flex flex-col gap-1">
                      <p id={`${id}-frecuentes`} className="text-xs font-semibold text-texto-2">
                        Pasajeros frecuentes
                      </p>
                      <ul role="listbox" aria-labelledby={`${id}-frecuentes`} className="divide-y divide-borde rounded-input border border-borde bg-superficie">
                        {sugerencias.map((p) => (
                          <li
                            key={p.nombre}
                            role="option"
                            aria-selected={false}
                            tabIndex={0}
                            onClick={() => elegirFrecuente(p)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                elegirFrecuente(p)
                              }
                            }}
                            className="flex min-h-tactil cursor-pointer items-center px-4 py-2 text-sm hover:bg-fondo focus-visible:outline-offset-[-2px]"
                          >
                            <span className="font-semibold text-texto">{p.nombre}</span>
                            <span className="text-texto-2">
                              {p.telefono && ` · ${p.telefono}`} · {nombreEmpresa(p.empresa_id)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
                {empresaConPasajero && campoEmpresa}
                <CampoTexto
                  id={idCampo('telefono_pasajero')}
                  etiqueta="Teléfono"
                  opcional
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="+56 9 1234 5678"
                  enterKeyHint="next"
                  error={errors.telefono_pasajero?.message}
                  {...register('telefono_pasajero')}
                />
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
                        placeholder={campo === 'origen' ? 'Calle y número, comuna' : '¿A dónde?'}
                        enterKeyHint="next"
                        valor={field.value}
                        alCambiar={(x) => poner(campo, x)}
                        onBlur={field.onBlur}
                        frecuentes={direcciones ?? []}
                        error={errors[campo]?.message}
                      />
                    )}
                  />
                ))}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Controller
                    control={control}
                    name="vehiculo_id"
                    render={({ field }) => (
                      <CampoSelect
                        id={idCampo('vehiculo_id')}
                        etiqueta="Vehículo"
                        placeholder="Elige el vehículo"
                        opciones={opcionesVehiculo}
                        valor={field.value}
                        alCambiar={(x) => poner('vehiculo_id', x)}
                        error={errors.vehiculo_id?.message}
                      />
                    )}
                  />
                  <CampoTexto
                    id={idCampo('fecha')}
                    etiqueta="Fecha"
                    type="date"
                    max={hoy}
                    error={errors.fecha?.message}
                    {...register('fecha')}
                  />
                </div>
              </Grupo>
            )}

            <Grupo titulo="Horario">
              <div className="grid grid-cols-2 gap-3">
                <CampoTexto
                  id={idCampo('hora_inicio')}
                  etiqueta="Hora inicio"
                  type="time"
                  error={errors.hora_inicio?.message}
                  {...register('hora_inicio')}
                />
                <CampoTexto
                  id={idCampo('hora_termino')}
                  etiqueta="Hora término"
                  type="time"
                  error={errors.hora_termino?.message}
                  ayuda={cruzaMedianoche && minutos !== null ? `Termina al día siguiente · ${minutos} min` : undefined}
                  {...register('hora_termino')}
                />
              </div>
              {minutos !== null && (
                <div className="flex flex-col gap-1">
                  <p className="text-sm text-primario">
                    Duración: <span className="cifras font-semibold">{formatearDuracion(minutos)}</span>
                  </p>
                  {minutos > MINUTOS_AVISO && <p className="text-sm text-alerta">¿Seguro? El viaje dura más de 5 horas.</p>}
                </div>
              )}
              {terminoFuturo && (
                <p role="status" className="text-sm font-medium text-alerta">
                  La hora de término es posterior a la hora actual. Revísala antes de guardar.
                </p>
              )}
            </Grupo>

            <Grupo titulo="Recorrido">
              <ResumenRutaEstimada ruta={ruta} siFalla="Ingresa los km del viaje a mano." />
              <Controller
                control={control}
                name="km"
                render={({ field }) => (
                  <CampoNumero
                    ref={field.ref}
                    id={idCampo('km')}
                    etiqueta="Kilómetros"
                    unidad="km"
                    decimales={1}
                    placeholder="0,0"
                    enterKeyHint="next"
                    valor={field.value}
                    alCambiar={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.km?.message}
                    ayuda={
                      field.value !== null && field.value > KM_AVISO
                        ? 'Son más de 500 km. Revisa el número.'
                        : kmRuta !== null && kmCorregidos(field.value, kmRuta)
                          ? `Corregido a mano: la ruta estimada es de ${formatearKm(kmRuta)}.`
                          : kmRuta !== null && field.value !== null
                            ? 'Precargado con la ruta estimada. Corrígelo solo si hubo desvío.'
                            : undefined
                    }
                  />
                )}
              />
              <div className="grid grid-cols-2 gap-3">
                <Controller
                  control={control}
                  name="peaje"
                  render={({ field }) => (
                    <CampoNumero
                      ref={field.ref}
                      id={idCampo('peaje')}
                      etiqueta="Peaje / TAG"
                      prefijo="$"
                      placeholder="0"
                      enterKeyHint="next"
                      valor={field.value}
                      alCambiar={field.onChange}
                      onBlur={field.onBlur}
                      error={errors.peaje?.message}
                      ayuda="Monto completo en pesos (ej.: 3.500)"
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="estacionamiento"
                  render={({ field }) => (
                    <CampoNumero
                      ref={field.ref}
                      id={idCampo('estacionamiento')}
                      etiqueta="Estacionamiento"
                      prefijo="$"
                      placeholder="0"
                      enterKeyHint="next"
                      valor={field.value}
                      alCambiar={field.onChange}
                      onBlur={field.onBlur}
                      error={errors.estacionamiento?.message}
                    />
                  )}
                />
              </div>
            </Grupo>

            <Grupo titulo="Pasajeros y tarifa">
              <Controller
                control={control}
                name="pasajeros"
                render={({ field }) => (
                  <Stepper
                    ref={field.ref}
                    id={idCampo('pasajeros')}
                    etiqueta="N.º de pasajeros"
                    min={1}
                    max={MAX_PASAJEROS}
                    etiquetaQuitar="Quitar un pasajero"
                    etiquetaAgregar="Agregar un pasajero"
                    valor={field.value}
                    alCambiar={cambiarPasajeros}
                    onBlur={field.onBlur}
                    error={errors.pasajeros?.message}
                  />
                )}
              />
              {!empresaConPasajero && campoEmpresa}
              {opcionesTarifa.length > 0 && (
                <CampoSelect
                  id={idCampo('tarifa_id')}
                  etiqueta="Tarifa"
                  placeholder="Elige una tarifa"
                  opciones={opcionesTarifa}
                  valor={v.tarifa_id}
                  alCambiar={(x) => poner('tarifa_id', x)}
                  error={errors.tarifa_id?.message}
                />
              )}
            </Grupo>
          </div>

          {/* Columna derecha fija en escritorio: cálculo, medio de pago y guardar */}
          <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:self-start">
            <TarjetaCalculoViaje
              calculo={calculo}
              tarifa={tarifa}
              km={v.km}
              minutos={minutos}
              nombrePasajero={v.nombre_pasajero}
              rol={rol}
              anterior={modo === 'editar_admin' ? viaje?.pago_movil : undefined}
              sinEmpresa={!v.empresa_id}
              editandoManual={v.editando_manual}
              manual={{
                id: idCampo('pago_movil_manual'),
                valor: v.pago_movil_manual,
                alCambiar: (x) => poner('pago_movil_manual', x),
                error: usarManual ? errors.pago_movil_manual?.message : undefined,
              }}
              valorManual={{
                id: idCampo('valor_manual'),
                valor: v.valor_manual,
                alCambiar: (x) => poner('valor_manual', x),
                error: errors.valor_manual?.message,
              }}
              alEditarManual={() => {
                poner('pago_movil_manual', calculo.pago_movil)
                poner('editando_manual', true)
              }}
              alVolverCalculo={() => {
                poner('editando_manual', false)
                poner('pago_movil_manual', null)
                poner('valor_manual', null)
              }}
            />

            <fieldset id={idCampo('medio_pago')} className="flex flex-col gap-2">
              <legend className="mb-2 font-titulo text-lg font-bold">Medio de pago</legend>
              <SelectorChips
                etiqueta="Medio de pago"
                ocultarEtiqueta
                columnas={3}
                opciones={MEDIOS}
                valor={v.medio_pago}
                alCambiar={(x) => {
                  setMedioElegido(true)
                  poner('medio_pago', x)
                }}
                error={errors.medio_pago?.message}
              />
              {v.medio_pago && <p className="text-sm text-texto-2">{AYUDA_MEDIO[v.medio_pago]}</p>}
            </fieldset>

            <div className="hidden flex-col gap-3 lg:flex">{avisos}</div>

            <BarraAccionFija
              resumen={
                <span className="lg:hidden">
                  Total del viaje <strong className="cifras">{pagoMovilResumen === null ? '—' : formatearCLP(pagoMovilResumen)}</strong>
                  {v.medio_pago && ` · ${ETIQUETAS_MEDIO_PAGO[v.medio_pago]}`}
                </span>
              }
              className="lg:pt-0 lg:[&>div:first-child]:hidden"
            >
              <Boton
                type="submit"
                anchoCompleto
                cargando={isSubmitting}
                textoCargando="Guardando…"
                icono={<Check aria-hidden="true" size={20} strokeWidth={2} />}
              >
                {props.textoGuardar ?? (modo === 'editar_admin' ? 'Guardar cambios' : 'Guardar viaje')}
              </Boton>
            </BarraAccionFija>
          </div>

          {/* Comentario: después del cálculo en móvil, bajo el formulario en escritorio */}
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 lg:row-start-2 lg:rounded-b-tarjeta lg:border lg:border-t-0 lg:border-borde lg:bg-superficie lg:p-6">
            <AreaTexto
              id={idCampo('comentario')}
              etiqueta="Comentario de pago"
              maximo={MAX_COMENTARIO}
              rows={2}
              value={comentarioMostrado}
              onChange={(e) => {
                poner('comentario', e.target.value)
                poner('comentario_auto', false)
              }}
              placeholder={comentarioGenerado || 'Se completa con el origen y el destino'}
              error={errors.comentario?.message}
              ayuda="Se genera solo. Puedes editarlo."
            />
            <div className="flex flex-col gap-3 lg:hidden">{avisos}</div>
          </div>
        </div>
      </fieldset>
    </form>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      <legend className="mb-4 font-titulo text-lg font-bold">{titulo}</legend>
      {children}
    </fieldset>
  )
}

function EsqueletoFormulario() {
  return (
    <div aria-busy="true" aria-label="Cargando formulario" className="grid gap-6 lg:grid-cols-12">
      <div className="flex flex-col gap-4 lg:col-span-7">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="block h-input rounded-input bg-segmento motion-safe:animate-pulse" />
        ))}
      </div>
      <span className="block h-80 rounded-tarjeta bg-segmento motion-safe:animate-pulse lg:col-span-5" />
    </div>
  )
}
