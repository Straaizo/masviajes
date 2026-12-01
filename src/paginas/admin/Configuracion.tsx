import { zodResolver } from '@hookform/resolvers/zod'
import { Check, RotateCcw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Aviso, Boton, CampoNumero, EncabezadoPagina, Modal, notificar, Tarjeta } from '@/componentes/ui'
import { useConfiguracion } from '@/datos/consultas'
import { guardarConfiguracion, restablecerDatosDemo } from '@/datos/repositorio'
import type { Configuracion as ConfiguracionModelo } from '@/tipos/modelo'

const porcentaje = (max: number) =>
  z
    .number({ message: 'Ingresa el porcentaje' })
    .min(0, `Debe estar entre 0 y ${max} %`)
    .max(max, `Debe estar entre 0 y ${max} %`)
    .nullable()
    .refine((n) => n !== null, 'Ingresa el porcentaje')

const esquema = z.object({
  comision_empresa_pct: porcentaje(50),
  comision_conductor_pct_defecto: porcentaje(100),
})
type Entrada = z.input<typeof esquema>
type Valores = z.output<typeof esquema>

/** Configuración (spec UX C11): comisiones, formato y restablecer datos demo. */
export function Configuracion() {
  const config = useConfiguracion()
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-4">
      <EncabezadoPagina titulo="Configuración" />
      {config ? <FormularioComisiones key={JSON.stringify(config)} config={config} /> : <div className="h-64 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />}
      <Seccion titulo="Formato">
        <dl className="grid gap-2 text-sm">
          <Fila etiqueta="Moneda">
            pesos chilenos (<span className="cifras">$2.982.617</span>)
          </Fila>
          <Fila etiqueta="Fechas">Día-mes-año (ej.: 01-12-2026)</Fila>
          <Fila etiqueta="Redondeo">al peso</Fila>
        </dl>
      </Seccion>
      <DatosDemo />
    </div>
  )
}

function FormularioComisiones({ config }: { config: ConfiguracionModelo }) {
  const [error, setError] = useState<string | null>(null)
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Entrada, unknown, Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      comision_empresa_pct: config.comision_empresa_pct,
      comision_conductor_pct_defecto: config.comision_conductor_pct_defecto,
    },
    mode: 'onChange',
  })

  async function guardar(v: Valores) {
    setError(null)
    try {
      const nueva = await guardarConfiguracion({
        comision_empresa_pct: v.comision_empresa_pct ?? 0,
        comision_conductor_pct_defecto: v.comision_conductor_pct_defecto ?? 0,
      })
      reset({ comision_empresa_pct: nueva.comision_empresa_pct, comision_conductor_pct_defecto: nueva.comision_conductor_pct_defecto })
      notificar({ texto: 'Configuración guardada. Las liquidaciones en borrador se recalcularon.' })
    } catch (e) {
      console.error('No se pudo guardar la configuración', e)
      setError(e instanceof Error && e.message ? e.message : 'Intenta de nuevo.')
    }
  }

  return (
    <Seccion titulo="Comisiones">
      <form noValidate onSubmit={handleSubmit(guardar)} className="flex flex-col gap-4">
        <Controller
          control={control}
          name="comision_empresa_pct"
          render={({ field }) => (
            <CampoNumero
              ref={field.ref}
              etiqueta="Comisión de la empresa"
              unidad="%"
              decimales={1}
              valor={field.value}
              alCambiar={field.onChange}
              onBlur={field.onBlur}
              ayuda="Se descuenta del total de servicios en la liquidación."
              error={errors.comision_empresa_pct?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="comision_conductor_pct_defecto"
          render={({ field }) => (
            <CampoNumero
              ref={field.ref}
              etiqueta="Comisión del conductor por defecto"
              unidad="%"
              decimales={1}
              valor={field.value}
              alCambiar={field.onChange}
              onBlur={field.onBlur}
              ayuda="Se usa cuando la tarifa no define otra."
              error={errors.comision_conductor_pct_defecto?.message}
            />
          )}
        />
        {error && (
          <Aviso tono="peligro" titulo="No pudimos guardar">
            {error}
          </Aviso>
        )}
        <div className="flex justify-end">
          <Boton
            type="submit"
            tamano="normal"
            disabled={!isDirty}
            cargando={isSubmitting}
            textoCargando="Guardando…"
            icono={<Check aria-hidden="true" size={18} strokeWidth={2} />}
            className="max-sm:w-full"
          >
            Guardar cambios
          </Boton>
        </div>
      </form>
    </Seccion>
  )
}

function DatosDemo() {
  const [confirmar, setConfirmar] = useState(false)
  const [trabajando, setTrabajando] = useState(false)

  async function restablecer() {
    setTrabajando(true)
    try {
      await restablecerDatosDemo()
      notificar({ texto: 'Datos demo restablecidos' })
      setConfirmar(false)
    } catch (e) {
      console.error('No se pudieron restablecer los datos', e)
      notificar({ texto: 'No pudimos restablecer los datos. Intenta de nuevo.' })
    } finally {
      setTrabajando(false)
    }
  }

  return (
    <Seccion titulo="Datos de demostración">
      <p className="text-sm text-texto-2">Vuelve a cargar los viajes, cargas y pagos de ejemplo.</p>
      <Boton
        variante="peligro"
        tamano="normal"
        icono={<RotateCcw aria-hidden="true" size={18} strokeWidth={2} />}
        onClick={() => setConfirmar(true)}
        className="self-start max-sm:w-full"
      >
        Restablecer datos demo
      </Boton>
      <Modal
        abierto={confirmar}
        alCerrar={() => setConfirmar(false)}
        titulo="¿Restablecer los datos de demostración?"
        descripcion="Se borrarán los cambios hechos en este navegador."
        tamano="confirmacion"
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" onClick={() => setConfirmar(false)}>
              Cancelar
            </Boton>
            <Boton variante="peligro-solido" tamano="normal" cargando={trabajando} textoCargando="Restableciendo…" onClick={restablecer}>
              Restablecer
            </Boton>
          </>
        }
      />
    </Seccion>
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

function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="font-medium text-etiqueta">{etiqueta}:</dt>
      <dd className="text-texto">{children}</dd>
    </div>
  )
}
