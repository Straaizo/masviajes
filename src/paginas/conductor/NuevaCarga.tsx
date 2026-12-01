import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronDown, CircleCheck, Fuel, Trash2, TriangleAlert } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { useController, useForm, useWatch, type Control, type FieldErrors } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { BloqueDocumento, estadoBoleta, estadoComprobante, FotoDocumento, fechaTabla, type EstadoDoc } from '@/componentes/combustible'
import {
  Aviso,
  BarraAccionFija,
  Boton,
  CampoFoto,
  CampoNumero,
  CampoSelect,
  CampoTexto,
  EncabezadoPagina,
  ListaDesglose,
  Modal,
  notificar,
  SelectorChips,
  clasesEnlaceAccion,
} from '@/componentes/ui'
import { useCarga, useCargas, usePeriodoCerrado, useVehiculoDelDia, useVehiculos, type CargaDetallada } from '@/datos/consultas'
import {
  actualizarDocumentosCarga,
  eliminarCarga,
  ErrorNegocio,
  registrarCarga,
  restaurarCarga,
  type DatosBoleta,
  type DatosComprobante,
} from '@/datos/repositorio'
import { useConexion } from '@/hooks/useConexion'
import { cn } from '@/lib/cn'
import { ETIQUETAS_COMBUSTIBLE } from '@/lib/etiquetas'
import { formatearCLP, formatearLitros, formatearPatente } from '@/lib/formato'
import { hoyIso, nombrePeriodo, periodoDe } from '@/lib/periodo'
import { validarRut } from '@/lib/rut'
import { calcularIva, desglosarTotal, TOLERANCIA_BOLETA } from '@/lib/validaciones'
import { useSesion } from '@/stores/sesion'
import type { CargaCombustible, TipoCombustible, Vehiculo } from '@/tipos/modelo'

const TIPOS: readonly { valor: TipoCombustible; etiqueta: string }[] = [
  { valor: '93', etiqueta: '93' },
  { valor: '95', etiqueta: '95' },
  { valor: '97', etiqueta: '97' },
  { valor: 'diesel', etiqueta: 'Diésel' },
]
const LITROS_AVISO = 120
const ERROR_GENERICO = 'No pudimos guardar. Tus datos siguen aquí; intenta de nuevo.'
const SUFIJO_SIN_SENAL = ' · se sincronizará cuando vuelva la señal'

const archivo = z.custom<File | null>((v) => v === null || v instanceof Blob)
const numero = z.number().nullable()

const esquemaBase = z.object({
  vehiculo_id: z.string().nullable(),
  monto: numero,
  litros: numero,
  tipo: z.enum(['93', '95', '97', 'diesel']).nullable(),
  estacion: z.string(),
  fecha: z.string(),
  c_foto: archivo,
  c_monto: numero,
  c_fecha: z.string(),
  c_operacion: z.string(),
  b_foto: archivo,
  b_rut: z.string(),
  b_neto: numero,
  b_iva: numero,
  b_total: numero,
  b_litros: numero,
  b_tipo: z.enum(['93', '95', '97', 'diesel']).nullable(),
  b_patente: z.string(),
  b_fecha: z.string(),
  /** Campos con valor copiado de otro (campo → etiqueta de origen) */
  copiados: z.record(z.string(), z.string()),
})

type Valores = z.infer<typeof esquemaBase>
type Campo = keyof Valores

const ORDEN: readonly Campo[] = ['monto', 'litros', 'tipo', 'fecha', 'c_monto', 'c_fecha', 'b_rut', 'b_neto', 'b_iva', 'b_total', 'b_litros', 'b_fecha']

/** Un campo cuenta como ingresado a mano si tiene valor y no fue copiado. */
function manual(v: Valores, campo: Campo): boolean {
  const valor = v[campo]
  return valor !== null && valor !== '' && !(campo in v.copiados)
}

/** El comprobante se guarda si tiene foto, n.º de operación o un monto escrito a mano. */
function comprobanteIncluido(v: Valores): boolean {
  return v.c_foto !== null || v.c_operacion.trim() !== '' || manual(v, 'c_monto')
}

/** La boleta se guarda si tiene foto o algún dato propio escrito a mano. */
function boletaIncluida(v: Valores): boolean {
  return v.b_foto !== null || v.b_rut.trim() !== '' || manual(v, 'b_neto') || manual(v, 'b_iva') || manual(v, 'b_total')
}

function crearEsquema(edicion: CargaCombustible | null, hoy: string) {
  return esquemaBase.superRefine((d, ctx) => {
    const poner = (campo: Campo, mensaje: string) => ctx.addIssue({ code: 'custom', path: [campo], message: mensaje })
    if (!edicion) {
      if (d.monto === null || d.monto <= 0) poner('monto', 'Ingresa el monto pagado')
      if (d.litros === null || d.litros <= 0) poner('litros', 'Ingresa los litros')
      if (!d.tipo) poner('tipo', 'Elige el tipo de combustible')
      if (!d.vehiculo_id) poner('vehiculo_id', 'Elige el vehículo')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) poner('fecha', 'Ingresa la fecha de la carga')
      else if (d.fecha > hoy) poner('fecha', 'La fecha no puede ser posterior a hoy')
    }
    const conComprobante = (!edicion || !edicion.comprobante) && comprobanteIncluido(d)
    const conBoleta = (!edicion || !edicion.boleta) && boletaIncluida(d)
    if (conComprobante) {
      if (d.c_monto === null || d.c_monto <= 0) poner('c_monto', 'Ingresa el monto del comprobante')
      if (!d.c_fecha) poner('c_fecha', 'Ingresa la fecha del comprobante')
    }
    if (conBoleta) {
      if (d.b_rut.trim() && !validarRut(d.b_rut)) poner('b_rut', 'Revisa el RUT. Ejemplo: 76.123.456-7')
      // Neto e IVA son opcionales: si faltan, se calculan del total al guardar
      if (d.b_total === null || d.b_total <= 0) poner('b_total', 'Ingresa el total de la boleta')
      else if (d.b_neto !== null && d.b_iva !== null && Math.abs(d.b_neto + d.b_iva - d.b_total) > TOLERANCIA_BOLETA)
        poner('b_total', `Neto + IVA (${formatearCLP(d.b_neto + d.b_iva)}) no suma el total (${formatearCLP(d.b_total)})`)
      if (!d.b_fecha) poner('b_fecha', 'Ingresa la fecha de la boleta')
    }
  })
}

function valoresIniciales(edicion: CargaCombustible | null, vehiculo: Vehiculo | null, tipo: TipoCombustible, hoy: string): Valores {
  const monto = edicion?.monto ?? null
  const fecha = edicion?.fecha ?? hoy
  const tipoInicial = edicion?.tipo_combustible ?? tipo
  const copiados: Record<string, string> = { c_fecha: 'Fecha', b_fecha: 'Fecha', b_tipo: 'Tipo de combustible' }
  if (vehiculo) copiados.b_patente = 'Vehículo'
  const desglose = monto ? desglosarTotal(monto) : null
  if (edicion) {
    Object.assign(copiados, { c_monto: 'Monto total', b_total: 'Monto total', b_neto: 'Total', b_iva: 'Total' })
    if (edicion.litros) copiados.b_litros = 'Litros'
  }
  return {
    vehiculo_id: edicion?.vehiculo_id ?? vehiculo?.id ?? null,
    monto,
    litros: edicion?.litros ?? null,
    tipo: tipoInicial,
    estacion: edicion?.estacion ?? '',
    fecha,
    c_foto: null,
    c_monto: edicion ? monto : null,
    c_fecha: fecha,
    c_operacion: '',
    b_foto: null,
    b_rut: '',
    b_neto: edicion ? (desglose?.neto ?? null) : null,
    b_iva: edicion ? (desglose?.iva ?? null) : null,
    b_total: edicion ? monto : null,
    b_litros: edicion?.litros ?? null,
    b_tipo: tipoInicial,
    b_patente: vehiculo ? formatearPatente(vehiculo.patente) : '',
    b_fecha: fecha,
    copiados,
  }
}

/** A7 · Registrar carga (o completar los documentos de una carga con `?carga=id`). */
export function NuevaCarga() {
  const usuario = useSesion((s) => s.usuario)
  const [params] = useSearchParams()
  const cargaId = params.get('carga') ?? undefined
  const carga = useCarga(cargaId)
  const vehiculos = useVehiculos(true)
  const vehiculoDelDia = useVehiculoDelDia(usuario?.id)
  const anteriores = useCargas({ conductorId: usuario?.id })

  const listo = vehiculos !== undefined && vehiculoDelDia !== undefined && anteriores !== undefined && (!cargaId || carga !== undefined)
  if (!listo)
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <EncabezadoPagina titulo={cargaId ? 'Completar carga' : 'Registrar carga'} volverA="/app/combustible" />
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-40 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
        ))}
      </div>
    )
  if (cargaId && carga === null)
    return (
      <div className="flex flex-col gap-6">
        <EncabezadoPagina titulo="Completar carga" volverA="/app/combustible" />
        <Aviso tono="peligro">No encontramos esta carga. Puede que se haya eliminado.</Aviso>
      </div>
    )

  const vehiculoEdicion = carga ? (vehiculos.find((v) => v.id === carga.vehiculo_id) ?? carga.vehiculo ?? null) : null
  return (
    <FormularioCarga
      key={carga?.id ?? 'nueva'}
      conductorId={usuario?.id ?? ''}
      edicion={carga ?? null}
      vehiculos={vehiculos}
      vehiculoInicial={vehiculoEdicion ?? vehiculoDelDia ?? vehiculos[0] ?? null}
      tipoInicial={anteriores[0]?.tipo_combustible ?? 'diesel'}
    />
  )
}

interface PropsFormulario {
  conductorId: string
  edicion: CargaDetallada | null
  vehiculos: Vehiculo[]
  vehiculoInicial: Vehiculo | null
  tipoInicial: TipoCombustible
}

function FormularioCarga({ conductorId, edicion, vehiculos, vehiculoInicial, tipoInicial }: PropsFormulario) {
  const navegar = useNavigate()
  const enLinea = useConexion()
  const id = useId()
  const idCampo = (c: Campo) => `${id}-${c}`
  const [hoy] = useState(() => hoyIso())
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)
  const [eligiendoVehiculo, setEligiendoVehiculo] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [confirmarEliminar, setConfirmarEliminar] = useState(false)
  const [fotosProcesando, setFotosProcesando] = useState(0)
  const alProcesarFoto = useCallback((procesando: boolean) => setFotosProcesando((n) => Math.max(0, n + (procesando ? 1 : -1))), [])
  // Carga de un mes con liquidación cerrada: solo lectura
  const periodoCerrado = usePeriodoCerrado(conductorId, edicion?.fecha) === true
  const mesCerrado = edicion ? (nombrePeriodo(periodoDe(edicion.fecha)).split(' ')[0] ?? '').toLowerCase() : ''

  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isSubmitted, isDirty },
  } = useForm<Valores>({
    resolver: zodResolver(crearEsquema(edicion, hoy)),
    defaultValues: valoresIniciales(edicion, vehiculoInicial, tipoInicial, hoy),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    shouldFocusError: false,
  })
  const v = useWatch({ control }) as Valores

  /* ---------- Autocompletar entre bloques (sin pisar lo escrito a mano) ---------- */
  function poner<C extends Campo>(campo: C, valor: Valores[C]) {
    setValue(campo, valor as never, { shouldDirty: true, shouldValidate: isSubmitted })
  }

  function copiar(campo: Campo, valor: Valores[Campo], fuente: string) {
    const actual = getValues()
    const vacio = actual[campo] === null || actual[campo] === ''
    if (!vacio && !(campo in actual.copiados)) return false
    poner(campo, valor)
    poner('copiados', { ...getValues('copiados'), [campo]: fuente })
    return true
  }

  function escritoAMano(campo: Campo) {
    const { [campo]: _quitado, ...resto } = getValues('copiados')
    poner('copiados', resto)
  }

  function desglosarBoleta(total: number | null) {
    const c = getValues('copiados')
    const libres = (getValues('b_neto') === null || 'b_neto' in c) && (getValues('b_iva') === null || 'b_iva' in c)
    if (!libres) return
    const d = total ? desglosarTotal(total) : { neto: null, iva: null }
    poner('b_neto', d.neto)
    poner('b_iva', d.iva)
    poner('copiados', { ...getValues('copiados'), b_neto: 'Total', b_iva: 'Total' })
  }

  function cambiarMonto(monto: number | null) {
    poner('monto', monto)
    copiar('c_monto', monto, 'Monto total')
    if (copiar('b_total', monto, 'Monto total')) desglosarBoleta(monto)
  }

  function cambiarVehiculo(vehiculoId: string) {
    poner('vehiculo_id', vehiculoId)
    const vehiculo = vehiculos.find((x) => x.id === vehiculoId)
    if (vehiculo) copiar('b_patente', formatearPatente(vehiculo.patente), 'Vehículo')
    setEligiendoVehiculo(false)
  }

  const ayudaCopia = (campo: Campo) => (v.copiados[campo] && v[campo] !== null && v[campo] !== '' ? `Copiado de «${v.copiados[campo]}»` : undefined)

  /* ---------- Estado de los documentos ---------- */
  const conComprobante = comprobanteIncluido(v)
  const conBoleta = boletaIncluida(v)
  const montoTotal = v.monto ?? 0
  const estadoNuevoComprobante: EstadoDoc = !conComprobante
    ? 'falta'
    : v.c_monto && montoTotal && v.c_monto !== montoTotal
      ? 'diferencias'
      : v.c_foto && v.c_monto
        ? 'completo'
        : 'sin_foto'
  const boletaCuadra =
    v.b_neto !== null && v.b_iva !== null && v.b_total !== null && Math.abs(v.b_neto + v.b_iva - v.b_total) <= TOLERANCIA_BOLETA
  const estadoNuevaBoleta: EstadoDoc = !conBoleta
    ? 'falta'
    : v.b_neto !== null && v.b_iva !== null && v.b_total !== null && !boletaCuadra
      ? 'diferencias'
      : v.b_foto && v.b_total
        ? 'completo'
        : 'sin_foto'
  const ivaEsperado = v.b_neto !== null ? calcularIva(v.b_neto) : null
  const avisoIva = conBoleta && ivaEsperado !== null && v.b_iva !== null && Math.abs(ivaEsperado - v.b_iva) > TOLERANCIA_BOLETA
  const comprobanteGuardado = edicion?.comprobante ?? null
  const boletaGuardada = edicion?.boleta ?? null
  const faltaraComprobante = !comprobanteGuardado && !conComprobante
  const faltaraBoleta = !boletaGuardada && !conBoleta
  const vehiculo = vehiculos.find((x) => x.id === v.vehiculo_id) ?? vehiculoInicial

  /* ---------- Guardar ---------- */
  function enfocarPrimerError(e: FieldErrors<Valores>) {
    const campo = ORDEN.find((c) => e[c])
    const el = campo ? document.getElementById(idCampo(campo)) : null
    ;(el?.matches('input, button') ? el : el?.querySelector<HTMLElement>('[tabindex="0"], input, button'))?.focus()
  }

  async function enviar(d: Valores) {
    setErrorGuardar(null)
    const comprobante: DatosComprobante | null =
      !comprobanteGuardado && comprobanteIncluido(d)
        ? { foto: d.c_foto, monto: d.c_monto ?? 0, fecha: d.c_fecha, numero_operacion: d.c_operacion }
        : null
    const boleta: DatosBoleta | null =
      !boletaGuardada && boletaIncluida(d)
        ? {
            foto: d.b_foto,
            rut_emisor: d.b_rut,
            neto: d.b_neto ?? Math.round((d.b_total ?? 0) / 1.19),
            iva: d.b_iva ?? (d.b_total ?? 0) - Math.round((d.b_total ?? 0) / 1.19),
            total: d.b_total ?? 0,
            litros: d.b_litros ?? d.litros ?? 0,
            tipo: d.b_tipo ?? d.tipo ?? 'diesel',
            patente: d.b_patente,
            fecha: d.b_fecha,
          }
        : null
    if (!comprobante && !boleta) {
      setErrorGuardar(
        edicion ? 'Agrega los datos o la foto del documento que falta.' : 'Agrega al menos un documento: la foto del comprobante o de la boleta.',
      )
      return
    }
    const sufijo = enLinea ? '' : SUFIJO_SIN_SENAL
    try {
      if (edicion) {
        const actualizada = await actualizarDocumentosCarga(edicion.id, {
          ...(comprobante ? { comprobante } : {}),
          ...(boleta ? { boleta } : {}),
        })
        const falta = !actualizada.comprobante ? 'Falta comprobante' : !actualizada.boleta ? 'Falta boleta' : null
        notificar({ texto: `${falta ? `Carga actualizada · ${falta}` : 'Carga completa'}${sufijo}` })
      } else {
        const nueva = await registrarCarga({
          conductor_id: conductorId,
          vehiculo_id: d.vehiculo_id ?? '',
          fecha: d.fecha,
          monto: d.monto ?? 0,
          litros: d.litros,
          tipo_combustible: d.tipo ?? 'diesel',
          estacion: d.estacion,
          comprobante,
          boleta,
        })
        const falta = !nueva.comprobante ? 'Falta comprobante' : !nueva.boleta ? 'Falta boleta' : null
        notificar({
          texto: `Carga guardada · ${falta ?? formatearCLP(nueva.monto)}${sufijo}`,
          accion: falta ? { texto: 'Completar', alPresionar: () => navegar(`/app/combustible/nueva?carga=${nueva.id}`) } : undefined,
        })
      }
      navegar('/app/combustible')
    } catch (e) {
      setErrorGuardar(e instanceof ErrorNegocio ? e.message : ERROR_GENERICO)
    }
  }

  async function eliminar() {
    if (!edicion) return
    try {
      const copia: CargaCombustible = { ...edicion }
      await eliminarCarga(edicion.id)
      setConfirmarEliminar(false)
      notificar({
        texto: 'Carga eliminada',
        accion: {
          texto: 'Deshacer',
          alPresionar: () => {
            restaurarCarga(copia).catch((error: unknown) => console.error('No se pudo restaurar la carga', error))
          },
        },
      })
      navegar('/app/combustible')
    } catch (e) {
      setConfirmarEliminar(false)
      setErrorGuardar(e instanceof ErrorNegocio ? e.message : ERROR_GENERICO)
    }
  }

  function volver() {
    if (isDirty) setConfirmarSalida(true)
    else navegar('/app/combustible')
  }

  const cantidadErrores = Object.keys(errors).length

  return (
    <form noValidate aria-label={edicion ? 'Completar carga' : 'Registrar carga'} onSubmit={handleSubmit(enviar, enfocarPrimerError)} className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo={edicion ? 'Completar carga' : 'Registrar carga'}
        volverA={volver}
        subtitulo={
          vehiculo ? (
            <span className="inline-flex flex-wrap items-center gap-x-2">
              {vehiculo.marca} {vehiculo.modelo} · {formatearPatente(vehiculo.patente)}
              {!edicion && vehiculos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setEligiendoVehiculo((x) => !x)}
                  aria-expanded={eligiendoVehiculo}
                  className={clasesEnlaceAccion}
                >
                  Cambiar vehículo
                </button>
              )}
            </span>
          ) : (
            'Sin vehículo asignado'
          )
        }
      />

      {edicion ? (
        <section aria-labelledby={`${id}-esencial`} className="flex flex-col gap-3 rounded-tarjeta bg-superficie shadow-tarjeta p-4 sm:p-5">
          <h2 id={`${id}-esencial`} className="text-lg font-bold">
            Carga del {fechaTabla(edicion.fecha)}
          </h2>
          <ListaDesglose
            filas={[
              { etiqueta: 'Estación', valor: edicion.estacion || '—' },
              { etiqueta: 'Combustible', valor: `${ETIQUETAS_COMBUSTIBLE[edicion.tipo_combustible]}${edicion.litros ? ` · ${formatearLitros(edicion.litros)}` : ''}` },
              { etiqueta: 'Monto total', valor: formatearCLP(edicion.monto), destacado: true, concepto: 'combustible' },
            ]}
          />
        </section>
      ) : (
        <section aria-labelledby={`${id}-esencial`} className="flex flex-col gap-4">
          <h2 id={`${id}-esencial`} className="text-lg font-bold">
            Lo esencial
          </h2>
          {(eligiendoVehiculo || !vehiculo) && (
            <CampoSelect
              id={idCampo('vehiculo_id')}
              etiqueta="Vehículo"
              placeholder="Elige un vehículo"
              opciones={vehiculos.map((x) => ({ valor: x.id, etiqueta: `${x.marca} ${x.modelo}`, detalle: formatearPatente(x.patente) }))}
              valor={v.vehiculo_id}
              alCambiar={cambiarVehiculo}
              error={errors.vehiculo_id?.message}
            />
          )}
          <div className="grid grid-cols-2 gap-3">
            <CampoNumeroForm
              control={control}
              nombre="monto"
              id={idCampo('monto')}
              etiqueta="Monto total"
              prefijo="$"
              placeholder="0"
              alCambiarValor={cambiarMonto}
            />
            <CampoNumeroForm
              control={control}
              nombre="litros"
              id={idCampo('litros')}
              etiqueta="Litros"
              decimales={1}
              unidad="L"
              placeholder="0,0"
              alCambiarValor={(n) => {
                poner('litros', n)
                copiar('b_litros', n, 'Litros')
              }}
              aviso={v.litros !== null && v.litros > LITROS_AVISO ? `Son más de ${LITROS_AVISO} litros. Revisa.` : undefined}
            />
          </div>
          <SelectorChips
            className="[&_[role=radiogroup]]:scroll-mt-24"
            etiqueta="Tipo de combustible"
            opciones={TIPOS}
            valor={v.tipo}
            columnas={4}
            concepto="combustible"
            error={errors.tipo?.message}
            alCambiar={(t) => {
              poner('tipo', t)
              copiar('b_tipo', t, 'Tipo de combustible')
            }}
          />
          <CampoTexto
            etiqueta="Estación"
            opcional
            placeholder="Ej.: Copec Vespucio Sur"
            autoComplete="off"
            {...register('estacion')}
          />
          <CampoTexto
            id={idCampo('fecha')}
            etiqueta="Fecha"
            type="date"
            max={hoy}
            error={errors.fecha?.message}
            {...register('fecha', {
              onChange: (e: { target: { value: string } }) => {
                copiar('c_fecha', e.target.value, 'Fecha')
                copiar('b_fecha', e.target.value, 'Fecha')
              },
            })}
          />
        </section>
      )}

      {periodoCerrado && (
        <Aviso tono="alerta" titulo={`La liquidación de ${mesCerrado} está cerrada`}>
          Ya no puedes cambiar los documentos de esta carga. Si falta algo, avisa al administrador para que la reabra.
        </Aviso>
      )}

      <fieldset disabled={periodoCerrado} className="flex min-w-0 flex-col gap-4">
        {comprobanteGuardado ? (
          <BloqueDocumento numero={1} tipo="comprobante" estado={estadoComprobante(comprobanteGuardado, edicion?.monto ?? 0)} soloLectura>
            <DocumentoGuardado
              fotoId={comprobanteGuardado.foto_local}
              alt="Foto del comprobante"
              filas={[
                { etiqueta: 'Monto', valor: formatearCLP(comprobanteGuardado.monto) },
                { etiqueta: 'Fecha', valor: fechaTabla(comprobanteGuardado.fecha) },
                { etiqueta: 'N.º de operación', valor: comprobanteGuardado.numero_operacion || '—' },
              ]}
            />
          </BloqueDocumento>
        ) : (
          <BloqueDocumento numero={1} tipo="comprobante" estado={estadoNuevoComprobante}>
            <CampoFotoForm
              control={control}
              nombre="c_foto"
              etiqueta="Foto del comprobante"
              ayuda="Que se lean el monto y el n.º de operación"
              alProcesar={alProcesarFoto}
            />
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
              <CampoNumeroForm
                control={control}
                nombre="c_monto"
                id={idCampo('c_monto')}
                etiqueta="Monto"
                prefijo="$"
                ayuda={ayudaCopia('c_monto')}
                alCambiarValor={(n) => {
                  poner('c_monto', n)
                  escritoAMano('c_monto')
                }}
                aviso={
                  v.c_monto && montoTotal && v.c_monto !== montoTotal && conComprobante
                    ? `No coincide con el monto total (${formatearCLP(montoTotal)}).`
                    : undefined
                }
              />
              <CampoTexto
                id={idCampo('c_fecha')}
                etiqueta="Fecha"
                type="date"
                max={hoy}
                ayuda={ayudaCopia('c_fecha')}
                error={errors.c_fecha?.message}
                {...register('c_fecha', { onChange: () => escritoAMano('c_fecha') })}
              />
            </div>
            <CampoTexto
              etiqueta="N.º de operación"
              placeholder="Ej.: 0045821"
              inputMode="numeric"
              autoComplete="off"
              {...register('c_operacion')}
            />
          </BloqueDocumento>
        )}

        {boletaGuardada ? (
          <BloqueDocumento numero={2} tipo="boleta" estado={estadoBoleta(boletaGuardada)} soloLectura>
            <DocumentoGuardado
              fotoId={boletaGuardada.foto_local}
              alt="Foto de la boleta"
              filas={[
                { etiqueta: 'RUT emisor', valor: boletaGuardada.rut_emisor || '—' },
                { etiqueta: 'Neto', valor: formatearCLP(boletaGuardada.neto) },
                { etiqueta: 'IVA', valor: formatearCLP(boletaGuardada.iva) },
                { etiqueta: 'Total', valor: formatearCLP(boletaGuardada.total) },
                { etiqueta: 'Litros', valor: formatearLitros(boletaGuardada.litros) },
              ]}
            />
          </BloqueDocumento>
        ) : (
          <BloqueDocumento numero={2} tipo="boleta" estado={estadoNuevaBoleta}>
            <CampoFotoForm
              control={control}
              nombre="b_foto"
              etiqueta="Foto de la boleta"
              ayuda="Que se lean el RUT, el total y los litros"
              alProcesar={alProcesarFoto}
            />
            <CampoNumeroForm
              control={control}
              nombre="b_total"
              id={idCampo('b_total')}
              etiqueta="Total de la boleta"
              prefijo="$"
              ayuda={ayudaCopia('b_total')}
              alCambiarValor={(n) => {
                poner('b_total', n)
                escritoAMano('b_total')
                desglosarBoleta(n)
              }}
            />
            <details
              className="group rounded-input border border-borde-input bg-superficie px-4 py-1 open:pb-4"
              open={!!(errors.b_rut || errors.b_total)}
            >
              <summary className="flex min-h-tactil cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-primario">
                Agregar datos de la boleta (opcional)
                <ChevronDown aria-hidden="true" size={20} strokeWidth={2} className="shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mb-3 text-sm text-texto-2">La oficina puede completarlos después. Neto e IVA se calculan solos con el total.</p>
              <div className="flex flex-col gap-4">
            <CampoTexto
              id={idCampo('b_rut')}
              etiqueta="RUT de la bencinera"
              placeholder="Ej.: 76.123.456-7"
              ayuda="Aparece arriba en la boleta"
              autoComplete="off"
              error={errors.b_rut?.message}
              {...register('b_rut')}
            />
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
              <CampoNumeroForm
                control={control}
                nombre="b_neto"
                id={idCampo('b_neto')}
                etiqueta="Neto"
                prefijo="$"
                ayuda={ayudaCopia('b_neto')}
                alCambiarValor={(n) => {
                  poner('b_neto', n)
                  escritoAMano('b_neto')
                }}
              />
              <CampoNumeroForm
                control={control}
                nombre="b_iva"
                id={idCampo('b_iva')}
                etiqueta="IVA"
                prefijo="$"
                ayuda={ayudaCopia('b_iva')}
                alCambiarValor={(n) => {
                  poner('b_iva', n)
                  escritoAMano('b_iva')
                }}
                aviso={avisoIva && ivaEsperado !== null ? `El IVA no es el 19 % del neto (${formatearCLP(ivaEsperado)}). Revisa la boleta.` : undefined}
              />
            </div>
            <p aria-live="polite" className="-mt-2 min-h-5 text-sm">
              {boletaCuadra && conBoleta && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-exito">
                  <CircleCheck aria-hidden="true" size={16} strokeWidth={2} />
                  Neto + IVA = total
                </span>
              )}
            </p>
              </div>
            </details>
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
              <CampoNumeroForm
                control={control}
                nombre="b_litros"
                id={idCampo('b_litros')}
                etiqueta="Litros"
                decimales={1}
                unidad="L"
                ayuda={ayudaCopia('b_litros')}
                alCambiarValor={(n) => {
                  poner('b_litros', n)
                  escritoAMano('b_litros')
                }}
              />
              <CampoSelect
                etiqueta="Tipo"
                opciones={TIPOS.map((t) => ({ valor: t.valor, etiqueta: ETIQUETAS_COMBUSTIBLE[t.valor] }))}
                valor={v.b_tipo}
                ayuda={ayudaCopia('b_tipo')}
                alCambiar={(t) => {
                  poner('b_tipo', t)
                  escritoAMano('b_tipo')
                }}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
              <CampoTexto
                etiqueta="Patente"
                autoComplete="off"
                className="[&_input]:uppercase"
                ayuda={ayudaCopia('b_patente')}
                {...register('b_patente', { onChange: () => escritoAMano('b_patente') })}
              />
              <CampoTexto
                id={idCampo('b_fecha')}
                etiqueta="Fecha"
                type="date"
                max={hoy}
                ayuda={ayudaCopia('b_fecha')}
                error={errors.b_fecha?.message}
                {...register('b_fecha', { onChange: () => escritoAMano('b_fecha') })}
              />
            </div>
          </BloqueDocumento>
        )}
      </fieldset>

      {!periodoCerrado && (faltaraBoleta || faltaraComprobante) && !(faltaraBoleta && faltaraComprobante) && (
        <Aviso tono="alerta">
          Puedes guardar sin {faltaraBoleta ? 'la boleta' : 'el comprobante'} y subirlo después. Quedará como «
          {faltaraBoleta ? 'Falta boleta' : 'Falta comprobante'}».
        </Aviso>
      )}
      {isSubmitted && cantidadErrores > 0 && (
        <Aviso tono="peligro">{cantidadErrores === 1 ? 'Revisa el campo marcado' : `Revisa los ${cantidadErrores} campos marcados`}</Aviso>
      )}
      {errorGuardar && <Aviso tono="peligro">{errorGuardar}</Aviso>}

      {edicion && !periodoCerrado && (
        <div>
          <Boton variante="peligro" tamano="normal" icono={<Trash2 aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setConfirmarEliminar(true)}>
            Eliminar carga
          </Boton>
        </div>
      )}

      <BarraAccionFija>
        <Boton
          type="submit"
          variante="combustible"
          anchoCompleto
          cargando={isSubmitting}
          textoCargando="Guardando…"
          disabled={fotosProcesando > 0 || periodoCerrado}
          icono={<Fuel aria-hidden="true" size={20} strokeWidth={2} />}
        >
          {fotosProcesando > 0 ? 'Procesando foto…' : edicion ? 'Guardar documentos' : 'Guardar carga'}
        </Boton>
      </BarraAccionFija>

      <Modal
        abierto={confirmarSalida}
        alCerrar={() => setConfirmarSalida(false)}
        tamano="confirmacion"
        titulo="¿Salir sin guardar?"
        descripcion="Se perderán los datos ingresados."
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" onClick={() => setConfirmarSalida(false)}>
              Seguir aquí
            </Boton>
            <Boton variante="peligro-solido" tamano="normal" onClick={() => navegar('/app/combustible')}>
              Salir
            </Boton>
          </>
        }
      />
      <Modal
        abierto={confirmarEliminar}
        alCerrar={() => setConfirmarEliminar(false)}
        tamano="confirmacion"
        titulo="¿Eliminar esta carga?"
        descripcion="Se quitará del total del mes y de la liquidación. Podrás deshacerlo desde el aviso."
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" onClick={() => setConfirmarEliminar(false)}>
              Cancelar
            </Boton>
            <Boton variante="peligro-solido" tamano="normal" onClick={() => void eliminar()}>
              Eliminar carga
            </Boton>
          </>
        }
      />
    </form>
  )
}

/* ---------- Piezas del formulario ---------- */

type CampoNumerico = 'monto' | 'litros' | 'c_monto' | 'b_neto' | 'b_iva' | 'b_total' | 'b_litros'

function CampoNumeroForm({
  control,
  nombre,
  alCambiarValor,
  aviso,
  ayuda,
  ...resto
}: {
  control: Control<Valores>
  nombre: CampoNumerico
  alCambiarValor: (n: number | null) => void
  aviso?: string
  ayuda?: string
  id: string
  etiqueta: string
  prefijo?: string
  unidad?: string
  decimales?: number
  placeholder?: string
}) {
  const { field, fieldState } = useController({ control, name: nombre })
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <CampoNumero
        {...resto}
        valor={field.value}
        alCambiar={alCambiarValor}
        onBlur={field.onBlur}
        error={fieldState.error?.message}
        ayuda={fieldState.error ? undefined : ayuda}
        min={0}
      />
      {aviso && !fieldState.error && (
        <p className="flex items-start gap-1.5 text-sm text-alerta">
          <TriangleAlert aria-hidden="true" size={16} strokeWidth={2} className="mt-0.5 shrink-0" />
          {aviso}
        </p>
      )}
    </div>
  )
}

function CampoFotoForm({
  control,
  nombre,
  etiqueta,
  ayuda,
  alProcesar,
}: {
  control: Control<Valores>
  nombre: 'c_foto' | 'b_foto'
  etiqueta: string
  ayuda: string
  alProcesar: (procesando: boolean) => void
}) {
  const { field } = useController({ control, name: nombre })
  return <CampoFoto etiqueta={etiqueta} valor={field.value} alCambiar={field.onChange} ayuda={ayuda} alProcesar={alProcesar} />
}

function DocumentoGuardado({ fotoId, alt, filas }: { fotoId: string | null; alt: string; filas: { etiqueta: string; valor: string }[] }) {
  return (
    <div className={cn('grid gap-4 min-[420px]:grid-cols-[120px_1fr]')}>
      <FotoDocumento fotoId={fotoId} alt={alt} className="h-32" />
      <ListaDesglose filas={filas} />
    </div>
  )
}
