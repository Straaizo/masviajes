import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Aviso, Boton, CampoSelect, CampoTexto, Interruptor, Modal, SelectorChips } from '@/componentes/ui'
import type { DatosUsuario } from '@/datos/repositorio'
import { formatearPatente } from '@/lib/formato'
import { esCorreo, formatearRut, validarRut } from '@/lib/rut'
import { validarTelefono } from '@/lib/validaciones'
import type { Rol, Usuario, Vehiculo } from '@/tipos/modelo'

const SIN_VEHICULO = '__ninguno__'

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Ingresa el nombre'),
  rut: z.string().refine(validarRut, 'Revisa el RUT. Ejemplo: 12.345.678-5'),
  correo: z.string().refine((c) => esCorreo(c.trim()), 'Revisa el correo. Ejemplo: nombre@empresa.cl'),
  telefono: z.string().refine((t) => validarTelefono(t) === null, 'Revisa el teléfono. Ejemplo: +56 9 1234 5678'),
  rol: z.enum(['admin', 'despachador', 'conductor']),
  vehiculo: z.string(),
  activo: z.boolean(),
})
type Valores = z.infer<typeof esquema>

export interface ModalUsuarioProps {
  abierto: boolean
  usuario?: Usuario
  /** Usuario con sesión: no puede desactivarse a sí mismo */
  propioId?: string
  vehiculos: readonly Vehiculo[]
  alCerrar: () => void
  /** crearUsuario / editarUsuario + vehículo habitual; lanza ErrorNegocio con mensaje */
  alGuardar: (datos: DatosUsuario, vehiculoId: string | null) => Promise<void>
}

/** "Nuevo usuario" / editar (spec UX C10). */
export function ModalUsuario(props: ModalUsuarioProps) {
  return props.abierto ? <Formulario {...props} /> : null
}

function Formulario({ usuario, propioId, vehiculos, alCerrar, alGuardar }: ModalUsuarioProps) {
  const [error, setError] = useState<string | null>(null)
  const habitual = usuario ? vehiculos.find((v) => v.conductor_habitual_id === usuario.id) : undefined
  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError: marcarError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: usuario?.nombre ?? '',
      rut: usuario?.rut ?? '',
      correo: usuario?.correo ?? '',
      telefono: usuario?.telefono ?? '',
      rol: usuario?.rol ?? 'conductor',
      vehiculo: habitual?.id ?? SIN_VEHICULO,
      activo: usuario?.activo ?? true,
    },
    mode: 'onSubmit',
  })
  const rol = useWatch({ control, name: 'rol' })
  const vehiculo = useWatch({ control, name: 'vehiculo' })
  const activo = useWatch({ control, name: 'activo' })
  const esPropio = !!usuario && usuario.id === propioId

  async function guardar(v: Valores) {
    setError(null)
    try {
      await alGuardar(
        { nombre: v.nombre, rut: v.rut, correo: v.correo, telefono: v.telefono.trim() || null, rol: v.rol, activo: v.activo },
        v.rol === 'conductor' && v.vehiculo !== SIN_VEHICULO ? v.vehiculo : null,
      )
    } catch (e) {
      console.error('No se pudo guardar el usuario', e)
      const mensaje = e instanceof Error ? e.message : ''
      if (/correo/i.test(mensaje)) marcarError('correo', { message: 'Ya existe un usuario con este correo' })
      else if (/RUT/.test(mensaje)) marcarError('rut', { message: 'Ya existe un usuario con este RUT' })
      else setError(mensaje || 'Intenta de nuevo.')
    }
  }

  const idForm = 'form-usuario'
  return (
    <Modal
      abierto
      alCerrar={alCerrar}
      titulo={usuario ? 'Editar usuario' : 'Nuevo usuario'}
      cerrarConFondo={!isDirty}
      acciones={
        <>
          <Boton variante="secundario" tamano="normal" onClick={alCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" form={idForm} tamano="normal" cargando={isSubmitting} textoCargando="Guardando…">
            {usuario ? 'Guardar cambios' : 'Crear usuario'}
          </Boton>
        </>
      }
    >
      <form id={idForm} noValidate onSubmit={handleSubmit(guardar)} className="flex flex-col gap-4">
        <CampoTexto etiqueta="Nombre" autoComplete="off" error={errors.nombre?.message} {...register('nombre')} />
        <CampoTexto
          etiqueta="RUT"
          placeholder="12.345.678-5"
          autoComplete="off"
          error={errors.rut?.message}
          {...register('rut', {
            onBlur: (e: { target: { value: string } }) => {
              if (validarRut(e.target.value)) setValue('rut', formatearRut(e.target.value))
            },
          })}
        />
        <CampoTexto etiqueta="Correo" type="email" autoComplete="off" error={errors.correo?.message} {...register('correo')} />
        <CampoTexto
          etiqueta="Teléfono"
          type="tel"
          inputMode="tel"
          opcional
          placeholder="+56 9 1234 5678"
          error={errors.telefono?.message}
          {...register('telefono')}
        />
        <SelectorChips<Rol>
          etiqueta="Rol"
          columnas={3}
          opciones={[
            { valor: 'conductor', etiqueta: 'Conductor' },
            { valor: 'despachador', etiqueta: 'Despachador' },
            { valor: 'admin', etiqueta: 'Administrador' },
          ]}
          valor={rol}
          alCambiar={(r) => setValue('rol', r, { shouldDirty: true })}
        />
        {rol === 'conductor' && (
          <CampoSelect
            etiqueta="Vehículo habitual"
            opcional
            opciones={[
              { valor: SIN_VEHICULO, etiqueta: 'Sin vehículo habitual' },
              ...vehiculos
                .filter((v) => v.estado === 'activo')
                .map((v) => ({ valor: v.id, etiqueta: `${v.marca} ${v.modelo}`, detalle: formatearPatente(v.patente) })),
            ]}
            valor={vehiculo}
            alCambiar={(x) => setValue('vehiculo', x, { shouldDirty: true })}
          />
        )}
        {usuario && (
          <Interruptor
            etiqueta="Activo"
            descripcion={esPropio ? 'No puedes desactivar tu propia cuenta' : 'Los usuarios inactivos no pueden ingresar.'}
            activo={activo}
            deshabilitado={esPropio}
            alCambiar={(a) => setValue('activo', a, { shouldDirty: true })}
          />
        )}
        {error && (
          <Aviso tono="peligro" titulo="No pudimos guardar">
            {error}
          </Aviso>
        )}
      </form>
    </Modal>
  )
}
