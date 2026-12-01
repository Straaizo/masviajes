import { zodResolver } from '@hookform/resolvers/zod'
import { Check, HandCoins } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { SelectFiltro } from '@/componentes/comunes/SelectFiltro'
import { ResumenCuadre, SelectorViajesPago } from '@/componentes/pagos'
import { Aviso, BarraAccionFija, Boton, CampoFoto, CampoNumero, CampoTexto, EncabezadoPagina, EstadoVacio, Modal, notificar } from '@/componentes/ui'
import { useViajesPendientesPago, type ViajeDetallado } from '@/datos/consultas'
import { db } from '@/datos/db'
import { ErrorNegocio, registrarPago } from '@/datos/repositorio'
import { useConexion } from '@/hooks/useConexion'
import { compararCronologico } from '@/lib/pagos'
import { hoyIso } from '@/lib/periodo'
import { empresaCorta } from '@/lib/texto'
import { useSesion } from '@/stores/sesion'

const esquema = z
  .object({
    foto: z.custom<File | null>((v) => v === null || v instanceof Blob),
    monto: z.number().nullable(),
    fecha: z.string(),
    origen: z.string(),
    numero_operacion: z.string(),
    viaje_ids: z.array(z.string()),
    hay_pendientes: z.boolean(),
  })
  .superRefine((d, ctx) => {
    const poner = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })
    if (d.monto === null || d.monto <= 0) poner('monto', 'Ingresa el monto recibido')
    if (!d.fecha) poner('fecha', 'Ingresa la fecha del pago')
    else if (d.fecha > hoyIso()) poner('fecha', 'La fecha no puede ser posterior a hoy')
    if (!d.origen.trim()) poner('origen', 'Indica quién transfirió')
    if (d.hay_pendientes && d.viaje_ids.length === 0) poner('viaje_ids', 'Elige al menos un viaje')
  })

type Valores = z.infer<typeof esquema>

/** A8 · Subir comprobante de un pago recibido y asociarlo a uno o varios viajes pendientes. */
export function NuevoPago() {
  const usuario = useSesion((s) => s.usuario)
  const pendientes = useViajesPendientesPago({ conductorId: usuario?.id })
  if (!usuario || pendientes === undefined)
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <EncabezadoPagina titulo="Subir comprobante" volverA="/app/pagos" />
        <div className="h-64 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
      </div>
    )
  return <FormularioPago usuarioId={usuario.id} pendientes={pendientes} />
}

function FormularioPago({ usuarioId, pendientes }: { usuarioId: string; pendientes: ViajeDetallado[] }) {
  const navegar = useNavigate()
  const enLinea = useConexion()
  const [params] = useSearchParams()
  const preseleccion = params.get('viaje')
  const [error, setError] = useState<string | null>(null)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [procesandoFoto, setProcesandoFoto] = useState(false)
  const [empresaFiltro, setEmpresaFiltro] = useState('')
  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isSubmitted, isDirty },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      foto: null,
      // Si viene desde un viaje, el monto parte con lo que costó ese viaje
      monto: pendientes.find((v) => v.id === preseleccion)?.pago_movil ?? null,
      fecha: hoyIso(),
      origen: '',
      numero_operacion: '',
      viaje_ids: preseleccion && pendientes.some((v) => v.id === preseleccion) ? [preseleccion] : [],
      hay_pendientes: pendientes.length > 0,
    },
    mode: 'onBlur',
  })
  const [monto, viajeIds] = useWatch({ control, name: ['monto', 'viaje_ids'] })
  const seleccion = new Set(viajeIds)
  const suma = pendientes.filter((v) => seleccion.has(v.id)).reduce((s, v) => s + (v.pago_movil ?? 0), 0)
  // Más recientes primero: el pago que llega suele ser de los últimos viajes
  const ordenados = useMemo(() => [...pendientes].sort((a, b) => compararCronologico(b, a)), [pendientes])
  const empresasPendientes = useMemo(() => {
    const porId = new Map(pendientes.map((v) => [v.empresa_id, empresaCorta(v.empresa?.nombre)]))
    return [...porId].map(([valor, etiqueta]) => ({ valor, etiqueta })).sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es'))
  }, [pendientes])
  const visibles = empresaFiltro ? ordenados.filter((v) => v.empresa_id === empresaFiltro) : ordenados

  function cambiarSeleccion(nueva: Set<string>) {
    // El selector solo conoce los viajes visibles: se conserva lo elegido en otras empresas
    const visiblesIds = new Set(visibles.map((v) => v.id))
    const resto = viajeIds.filter((id) => !visiblesIds.has(id))
    setValue('viaje_ids', [...resto, ...nueva], { shouldDirty: true, shouldValidate: isSubmitted })
  }

  async function enviar(d: Valores) {
    setError(null)
    const elegidos = pendientes.filter((v) => d.viaje_ids.includes(v.id))
    const empresas = new Set(elegidos.map((v) => v.empresa_id))
    try {
      await registrarPago(
        {
          empresa_id: empresas.size === 1 ? [...empresas][0] : null,
          monto: d.monto ?? 0,
          fecha: d.fecha,
          origen: d.origen,
          numero_operacion: d.numero_operacion,
          comprobante: d.foto,
          viaje_ids: d.viaje_ids,
        },
        usuarioId,
      )
      // Un pago que no alcanza deja pendientes los viajes que no cubre completos
      const n = d.viaje_ids.length
      let pagados = n
      try {
        pagados = (await db.viajes.bulkGet(d.viaje_ids)).filter((v) => v?.estado_pago === 'pagado').length
      } catch (e) {
        console.error('No se pudo contar los viajes pagados', e)
      }
      const detalle =
        n === 0
          ? 'sin viajes asociados'
          : pagados === n
            ? n === 1
              ? '1 viaje quedó pagado'
              : `${n} viajes quedaron pagados`
            : `${pagados} de ${n} viajes quedaron pagados; el resto sigue pendiente`
      notificar({ texto: `Pago guardado · ${detalle}${enLinea ? '' : ' · se sincronizará cuando vuelva la señal'}` })
      navegar('/app/pagos')
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos guardar. Tus datos siguen aquí; intenta de nuevo.')
    }
  }

  return (
    <form noValidate aria-label="Subir comprobante" onSubmit={handleSubmit(enviar)} className="flex flex-col gap-6">
      <EncabezadoPagina titulo="Subir comprobante" volverA={() => (isDirty ? setConfirmarSalida(true) : navegar('/app/pagos'))} />
      <Controller
        control={control}
        name="foto"
        render={({ field }) => (
          <CampoFoto
            etiqueta="Foto del comprobante"
            valor={field.value}
            alCambiar={field.onChange}
            alProcesar={setProcesandoFoto}
            ayuda="Que se lean el monto, la fecha y el n.º de operación"
          />
        )}
      />
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Controller
          control={control}
          name="monto"
          render={({ field, fieldState }) => (
            <CampoNumero etiqueta="Monto" prefijo="$" placeholder="0" valor={field.value} alCambiar={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message} />
          )}
        />
        <CampoTexto etiqueta="Fecha" type="date" max={hoyIso()} error={errors.fecha?.message} {...register('fecha')} />
      </div>
      <CampoTexto etiqueta="¿Quién te pagó?" placeholder="Ej.: Juan Soto, Banco Estado" ayuda="Nombre de quien transfirió o el banco" autoComplete="off" error={errors.origen?.message} {...register('origen')} />
      <CampoTexto etiqueta="N.º de operación" opcional placeholder="Ej.: 0045821" inputMode="numeric" autoComplete="off" {...register('numero_operacion')} />

      <section aria-labelledby="titulo-que-viajes" className="flex flex-col gap-3">
        <h2 id="titulo-que-viajes" className="text-lg font-bold">
          ¿Qué viajes paga?
        </h2>
        {pendientes.length === 0 ? (
          <div className="rounded-tarjeta bg-superficie shadow-tarjeta px-4">
            <EstadoVacio compacta icono={HandCoins} concepto="exito" titulo="No tienes viajes pendientes de pago" descripcion="Puedes guardar el comprobante igual." />
          </div>
        ) : (
          <>
            {empresasPendientes.length > 1 && (
              <SelectFiltro
                etiqueta="Empresa"
                todos="Todas las empresas"
                valor={empresaFiltro}
                alCambiar={setEmpresaFiltro}
                opciones={empresasPendientes}
                className="sm:max-w-[320px]"
              />
            )}
            <SelectorViajesPago viajes={visibles} seleccion={seleccion} alCambiar={cambiarSeleccion} />
            {errors.viaje_ids && <p className="text-sm font-medium text-peligro">{errors.viaje_ids.message}</p>}
          </>
        )}
      </section>

      {error && <Aviso tono="peligro">{error}</Aviso>}
      <BarraAccionFija
        resumen={
          pendientes.length > 0 ? (
            <ResumenCuadre montoPago={monto} montoViajes={suma} />
          ) : undefined
        }
      >
        <Boton
          type="submit"
          anchoCompleto
          cargando={isSubmitting}
          textoCargando="Guardando…"
          disabled={procesandoFoto}
          icono={<Check aria-hidden="true" size={20} strokeWidth={2} />}
        >
          {procesandoFoto ? 'Procesando foto…' : 'Guardar pago'}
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
            <Boton variante="peligro-solido" tamano="normal" onClick={() => navegar('/app/pagos')}>
              Salir
            </Boton>
          </>
        }
      />
    </form>
  )
}
