import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Aviso, Boton, CampoTexto, ControlSegmentado, Modal } from '@/componentes/ui'
import type { DatosEmpresa } from '@/datos/repositorio'
import { formatearRut, validarRut } from '@/lib/rut'
import { validarTelefono } from '@/lib/validaciones'
import type { Empresa } from '@/tipos/modelo'

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Ingresa el nombre de la empresa'),
  rut: z.string().refine((r) => !r.trim() || validarRut(r), 'Revisa el RUT. Ejemplo: 76.123.456-7'),
  contacto: z.string(),
  telefono: z.string().refine((t) => validarTelefono(t) === null, 'Revisa el teléfono. Ejemplo: +56 9 1234 5678'),
  tipo: z.enum(['contrato', 'particular']),
})
type Valores = z.infer<typeof esquema>

export interface ModalEmpresaProps {
  abierto: boolean
  /** Empresa a editar; sin ella, nueva */
  empresa?: Empresa
  alCerrar: () => void
  /** crearEmpresa / editarEmpresa; lanza ErrorNegocio con mensaje para mostrar */
  alGuardar: (datos: DatosEmpresa) => Promise<void>
}

/** "Nueva empresa" / "Editar empresa" (spec UX C8). */
export function ModalEmpresa({ abierto, empresa, alCerrar, alGuardar }: ModalEmpresaProps) {
  return abierto ? <Formulario empresa={empresa} alCerrar={alCerrar} alGuardar={alGuardar} /> : null
}

function Formulario({ empresa, alCerrar, alGuardar }: Omit<ModalEmpresaProps, 'abierto'>) {
  const [error, setError] = useState<string | null>(null)
  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: empresa?.nombre ?? '',
      rut: empresa?.rut ?? '',
      contacto: empresa?.contacto ?? '',
      telefono: empresa?.telefono ?? '',
      tipo: empresa?.tipo ?? 'contrato',
    },
    mode: 'onSubmit',
  })
  const tipo = useWatch({ control, name: 'tipo' })
  const sistema = empresa?.tipo === 'particular'

  async function guardar(v: Valores) {
    setError(null)
    try {
      await alGuardar({
        nombre: v.nombre,
        rut: v.rut.trim() ? v.rut : null,
        contacto: v.contacto,
        telefono: v.telefono,
        tipo: v.tipo,
        activa: empresa?.activa ?? true,
      })
    } catch (e) {
      console.error('No se pudo guardar la empresa', e)
      setError(e instanceof Error && e.message ? e.message : 'Intenta de nuevo.')
    }
  }

  const idForm = 'form-empresa'
  return (
    <Modal
      abierto
      alCerrar={alCerrar}
      titulo={empresa ? 'Editar empresa' : 'Nueva empresa'}
      cerrarConFondo={!isDirty}
      acciones={
        <>
          <Boton variante="secundario" tamano="normal" onClick={alCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" form={idForm} tamano="normal" cargando={isSubmitting} textoCargando="Guardando…">
            {empresa ? 'Guardar cambios' : 'Crear empresa'}
          </Boton>
        </>
      }
    >
      <form id={idForm} noValidate onSubmit={handleSubmit(guardar)} className="flex flex-col gap-4">
        <CampoTexto etiqueta="Nombre" autoComplete="off" disabled={sistema} error={errors.nombre?.message} {...register('nombre')} />
        <CampoTexto
          etiqueta="RUT"
          opcional
          placeholder="76.123.456-7"
          autoComplete="off"
          error={errors.rut?.message}
          {...register('rut', {
            onBlur: (e: { target: { value: string } }) => {
              if (validarRut(e.target.value)) setValue('rut', formatearRut(e.target.value))
            },
          })}
        />
        <CampoTexto etiqueta="Contacto" opcional placeholder="Ej.: Mesa de servicios" autoComplete="off" {...register('contacto')} />
        <CampoTexto
          etiqueta="Teléfono"
          opcional
          type="tel"
          inputMode="tel"
          placeholder="+56 2 2345 6789"
          error={errors.telefono?.message}
          {...register('telefono')}
        />
        {!sistema && (
          <ControlSegmentado
            etiqueta="Tipo"
            opciones={[
              { valor: 'contrato', etiqueta: 'Contrato' },
              { valor: 'particular', etiqueta: 'Particular' },
            ]}
            valor={tipo}
            alCambiar={(t) => setValue('tipo', t, { shouldDirty: true })}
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
