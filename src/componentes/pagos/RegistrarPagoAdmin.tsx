import { zodResolver } from '@hookform/resolvers/zod'
import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Aviso, BarraAccionFija, Boton, CampoFoto, CampoNumero, CampoSelect, CampoTexto, EncabezadoPagina, notificar } from '@/componentes/ui'
import { useEmpresas, useViajesPendientesPago } from '@/datos/consultas'
import { ErrorNegocio, registrarPago } from '@/datos/repositorio'
import { sugerirViajesParaPago } from '@/lib/pagos'
import { hoyIso } from '@/lib/periodo'
import { ResumenCuadre } from './CuadrePago'
import { ViajesQueCubre, type ModoAsignacion } from './ViajesQueCubre'

const SIN_EMPRESA = '__particular'

const esquema = z
  .object({
    empresa: z.string().nullable(),
    monto: z.number().nullable(),
    fecha: z.string(),
    origen: z.string(),
    numero_operacion: z.string(),
    foto: z.custom<File | null>((v) => v === null || v instanceof Blob),
  })
  .superRefine((d, ctx) => {
    if (d.monto === null || d.monto <= 0) ctx.addIssue({ code: 'custom', path: ['monto'], message: 'Ingresa el monto recibido' })
    if (!d.fecha) ctx.addIssue({ code: 'custom', path: ['fecha'], message: 'Ingresa la fecha del pago' })
  })

type Valores = z.infer<typeof esquema>

export interface RegistrarPagoAdminProps {
  usuarioId: string
  empresaInicial?: string | null
  viajesIniciales?: string[]
  alTerminar: () => void
}

/** C5 · Registrar pago (admin): datos del pago + viajes que cubre (automático o elegidos) con cuadre. */
export function RegistrarPagoAdmin({ usuarioId, empresaInicial, viajesIniciales = [], alTerminar }: RegistrarPagoAdminProps) {
  const empresas = useEmpresas(true)
  const [error, setError] = useState<string | null>(null)
  const [modo, setModo] = useState<ModoAsignacion>(viajesIniciales.length ? 'manual' : 'automatico')
  const [manual, setManual] = useState<Set<string>>(new Set(viajesIniciales))
  const [comprimiendo, setComprimiendo] = useState(false)
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: { empresa: empresaInicial ?? null, monto: null, fecha: hoyIso(), origen: '', numero_operacion: '', foto: null },
    mode: 'onBlur',
  })
  const [empresaSel, monto] = useWatch({ control, name: ['empresa', 'monto'] })
  const particular = empresas?.find((e) => e.tipo === 'particular')
  const conEmpresa = !!empresaSel && empresaSel !== SIN_EMPRESA && empresaSel !== particular?.id
  const empresaConsulta = conEmpresa ? (empresaSel ?? undefined) : particular?.id
  const pendientes = useViajesPendientesPago({ empresaId: empresaConsulta })
  const modoEfectivo: ModoAsignacion = conEmpresa ? modo : 'manual'

  const sugerencia = useMemo(() => {
    if (!pendientes || !monto) return { ids: new Set<string>(), parcial: null }
    const s = sugerirViajesParaPago(monto, pendientes)
    const ids = new Set(s.viaje_ids)
    const siguiente = pendientes.find((v) => !ids.has(v.id) && (v.pago_movil ?? 0) > s.diferencia)
    const parcial = siguiente && s.diferencia > 0 ? { id: siguiente.id, faltante: (siguiente.pago_movil ?? 0) - s.diferencia } : null
    return { ids, parcial }
  }, [pendientes, monto])
  const seleccion = modoEfectivo === 'automatico' ? sugerencia.ids : manual
  const sumaSeleccion = (pendientes ?? []).filter((v) => seleccion.has(v.id)).reduce((s, v) => s + (v.pago_movil ?? 0), 0)

  const opciones = [
    ...(empresas ?? []).filter((e) => e.tipo !== 'particular').map((e) => ({ valor: e.id, etiqueta: e.nombre })),
    { valor: SIN_EMPRESA, etiqueta: 'Particular (sin empresa)' },
  ]

  async function enviar(d: Valores) {
    setError(null)
    try {
      const ids = [...seleccion].filter((id) => pendientes?.some((v) => v.id === id))
      await registrarPago(
        {
          empresa_id: conEmpresa ? d.empresa : null,
          monto: d.monto ?? 0,
          fecha: d.fecha,
          origen: d.origen,
          numero_operacion: d.numero_operacion,
          comprobante: d.foto,
          viaje_ids: ids,
        },
        usuarioId,
      )
      const n = ids.length
      notificar({ texto: `Pago registrado · ${n === 0 ? 'sin viajes asociados' : n === 1 ? '1 viaje quedó pagado' : `${n} viajes quedaron pagados`}` })
      alTerminar()
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos guardar. Tus datos siguen aquí; intenta de nuevo.')
    }
  }

  return (
    <form noValidate aria-label="Registrar pago" onSubmit={handleSubmit(enviar)} className="flex flex-col gap-6 pb-[calc(var(--spacing-barra)+24px)] lg:pb-0">
      <EncabezadoPagina titulo="Registrar pago" subtitulo="Pagos recibidos" volverA={alTerminar} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start [&>*]:min-w-0">
        <section aria-labelledby="titulo-datos-pago" className="flex min-w-0 flex-col gap-4 rounded-tarjeta bg-superficie shadow-tarjeta p-4 sm:p-5 xl:col-span-5">
          <h2 id="titulo-datos-pago" className="text-lg font-bold">
            Datos del pago
          </h2>
          <Controller
            control={control}
            name="empresa"
            render={({ field }) => (
              <CampoSelect
                etiqueta="Empresa"
                placeholder="Elige la empresa (vacío si es particular)"
                opciones={opciones}
                valor={field.value}
                alCambiar={(e) => {
                  field.onChange(e)
                  setManual(new Set())
                }}
              />
            )}
          />
          <Controller
            control={control}
            name="monto"
            render={({ field, fieldState }) => (
              <CampoNumero etiqueta="Monto" prefijo="$" placeholder="0" valor={field.value} alCambiar={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message} />
            )}
          />
          <CampoTexto etiqueta="Fecha" type="date" max={hoyIso()} error={errors.fecha?.message} {...register('fecha')} />
          <CampoTexto etiqueta="Origen" opcional placeholder="Ej.: Transferencia Banco Chile" autoComplete="off" {...register('origen')} />
          <CampoTexto etiqueta="N.º de operación" opcional placeholder="Ej.: 0098812" autoComplete="off" {...register('numero_operacion')} />
          <Controller
            control={control}
            name="foto"
            render={({ field }) => <CampoFoto etiqueta="Comprobante" opcional valor={field.value} alCambiar={field.onChange} alProcesar={setComprimiendo} />}
          />
        </section>
        <div className="xl:col-span-7">
          <ViajesQueCubre
            pendientes={pendientes}
            modo={modoEfectivo}
            permiteAutomatico={conEmpresa}
            alCambiarModo={(m) => {
              if (m === 'manual') setManual(new Set(sugerencia.ids))
              setModo(m)
            }}
            seleccion={seleccion}
            alCambiar={(s) => {
              setManual(s)
              setModo('manual')
            }}
            monto={monto}
            parcial={sugerencia.parcial}
          />
        </div>
      </div>
      {error && <Aviso tono="peligro">{error}</Aviso>}
      <BarraAccionFija resumen={<ResumenCuadre montoPago={monto} montoViajes={sumaSeleccion} etiquetaViajes="Viajes" />}>
        <Boton variante="secundario" onClick={alTerminar}>
          Cancelar
        </Boton>
        <Boton type="submit" cargando={isSubmitting} disabled={comprimiendo} textoCargando="Guardando…" icono={<Check aria-hidden="true" size={20} strokeWidth={2} />}>
          Guardar pago
        </Boton>
      </BarraAccionFija>
    </form>
  )
}
