import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Aviso, Boton, CampoNumero, CampoSelect, CampoTexto, Interruptor, Modal } from '@/componentes/ui'
import type { DatosVehiculo } from '@/datos/repositorio'
import { formatearPatente } from '@/lib/formato'
import type { Usuario, Vehiculo } from '@/tipos/modelo'

const SIN_CONDUCTOR = '__ninguno__'
const ANIO_MAX = new Date().getFullYear() + 1

const esquema = z.object({
  patente: z
    .string()
    .refine((p) => /^[A-Z0-9]{5,8}$/.test(p.toUpperCase().replace(/[^A-Z0-9]/g, '')), 'Revisa la patente. Ejemplo: KTRL·21'),
  marca: z.string().trim().min(1, 'Ingresa la marca'),
  modelo: z.string().trim().min(1, 'Ingresa el modelo'),
  anio: z.number().int().min(1990, 'Revisa el año').max(ANIO_MAX, 'Revisa el año').nullable(),
  conductor: z.string(),
  activo: z.boolean(),
})
type Valores = z.infer<typeof esquema>

export interface ModalVehiculoProps {
  abierto: boolean
  vehiculo?: Vehiculo
  conductores: readonly Usuario[]
  alCerrar: () => void
  /** crearVehiculo / editarVehiculo; lanza ErrorNegocio con mensaje */
  alGuardar: (datos: DatosVehiculo) => Promise<void>
}

/** "Nuevo vehículo" / editar, con confirmación al desactivar (spec UX C9). */
export function ModalVehiculo(props: ModalVehiculoProps) {
  return props.abierto ? <Formulario {...props} /> : null
}

function Formulario({ vehiculo, conductores, alCerrar, alGuardar }: ModalVehiculoProps) {
  const [error, setError] = useState<string | null>(null)
  const [pendiente, setPendiente] = useState<Valores | null>(null)
  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      patente: vehiculo ? formatearPatente(vehiculo.patente) : '',
      marca: vehiculo?.marca ?? '',
      modelo: vehiculo?.modelo ?? '',
      anio: vehiculo?.anio ?? null,
      conductor: vehiculo?.conductor_habitual_id ?? SIN_CONDUCTOR,
      activo: vehiculo ? vehiculo.estado === 'activo' : true,
    },
    mode: 'onSubmit',
  })
  const conductor = useWatch({ control, name: 'conductor' })
  const activo = useWatch({ control, name: 'activo' })

  async function guardar(v: Valores) {
    setError(null)
    try {
      await alGuardar({
        patente: v.patente,
        marca: v.marca.trim(),
        modelo: v.modelo.trim(),
        anio: v.anio,
        conductor_habitual_id: v.conductor === SIN_CONDUCTOR ? null : v.conductor,
        estado: v.activo ? 'activo' : 'inactivo',
      })
    } catch (e) {
      console.error('No se pudo guardar el vehículo', e)
      setError(e instanceof Error && e.message ? e.message : 'Intenta de nuevo.')
    } finally {
      setPendiente(null)
    }
  }

  function alEnviar(v: Valores) {
    // Desactivar pide confirmación
    if (vehiculo?.estado === 'activo' && !v.activo) setPendiente(v)
    else return guardar(v)
  }

  const idForm = 'form-vehiculo'
  return (
    <>
      <Modal
        abierto={pendiente === null}
        alCerrar={alCerrar}
        titulo={vehiculo ? 'Editar vehículo' : 'Nuevo vehículo'}
        cerrarConFondo={!isDirty}
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" onClick={alCerrar}>
              Cancelar
            </Boton>
            <Boton type="submit" form={idForm} tamano="normal" cargando={isSubmitting} textoCargando="Guardando…">
              {vehiculo ? 'Guardar cambios' : 'Crear vehículo'}
            </Boton>
          </>
        }
      >
        <form id={idForm} noValidate onSubmit={handleSubmit(alEnviar)} className="flex flex-col gap-4">
          <CampoTexto
            etiqueta="Patente"
            placeholder="KTRL·21"
            autoComplete="off"
            autoCapitalize="characters"
            error={errors.patente?.message}
            {...register('patente')}
          />
          <div className="grid grid-cols-2 gap-3">
            <CampoTexto etiqueta="Marca" autoComplete="off" error={errors.marca?.message} {...register('marca')} />
            <CampoTexto etiqueta="Modelo" autoComplete="off" error={errors.modelo?.message} {...register('modelo')} />
          </div>
          <Controller
            control={control}
            name="anio"
            render={({ field }) => (
              <CampoNumero
                ref={field.ref}
                etiqueta="Año"
                opcional
                sinMiles
                valor={field.value}
                alCambiar={field.onChange}
                onBlur={field.onBlur}
                min={1990}
                max={ANIO_MAX}
                error={errors.anio?.message}
                className="max-w-40"
              />
            )}
          />
          <CampoSelect
            etiqueta="Conductor habitual"
            opciones={[
              { valor: SIN_CONDUCTOR, etiqueta: 'Sin conductor habitual' },
              ...conductores.map((c) => ({ valor: c.id, etiqueta: c.nombre })),
            ]}
            valor={conductor}
            alCambiar={(c) => setValue('conductor', c, { shouldDirty: true })}
          />
          <Interruptor
            etiqueta="Activo"
            descripcion="Los vehículos inactivos no aparecen al crear viajes."
            activo={activo}
            alCambiar={(a) => setValue('activo', a, { shouldDirty: true })}
          />
          {error && (
            <Aviso tono="peligro" titulo="No pudimos guardar">
              {error}
            </Aviso>
          )}
        </form>
      </Modal>
      <Modal
        abierto={pendiente !== null}
        alCerrar={() => setPendiente(null)}
        titulo={`¿Desactivar ${vehiculo ? formatearPatente(vehiculo.patente) : 'el vehículo'}?`}
        descripcion="No aparecerá al crear viajes. Su historial se mantiene."
        tamano="confirmacion"
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" onClick={() => setPendiente(null)}>
              Cancelar
            </Boton>
            <Boton variante="peligro-solido" tamano="normal" onClick={() => pendiente && void guardar(pendiente)}>
              Desactivar
            </Boton>
          </>
        }
      />
    </>
  )
}
