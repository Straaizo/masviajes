import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from 'lucide-react'
import { type ChangeEvent, useEffect, useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { EscenaCarretera } from '@/componentes/comunes/EscenaCarretera'
import { TarjetaInstalarApp } from '@/componentes/comunes/TarjetaInstalarApp'
import { Aviso, Boton, CampoTexto, Logo, Modal } from '@/componentes/ui'
import { formatearRut, validarIdentificador } from '@/lib/rut'
import { CLAVE_DEMO, CUENTAS_DEMO, destinoPorRol, ErrorAlmacenamiento, useSesion } from '@/stores/sesion'

const esquema = z.object({
  identificador: z
    .string()
    .trim()
    .min(1, 'Ingresa tu RUT o correo')
    .refine((v) => v === '' || validarIdentificador(v), 'Revisa el RUT o el correo. Ejemplo: 12.345.678-5'),
  clave: z.string().min(1, 'Ingresa tu contraseña'),
  recordar: z.boolean(),
})

type EntradaIngreso = z.input<typeof esquema>
type DatosIngreso = z.output<typeof esquema>

const PARECE_RUT = /^\d[\d.\-kK]*$/

export function Ingreso() {
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const desde = (ubicacion.state as { desde?: string } | null)?.desde
  const usuario = useSesion((s) => s.usuario)
  const ingresar = useSesion((s) => s.ingresar)
  const [mostrarClave, setMostrarClave] = useState(false)
  const [errorIngreso, setErrorIngreso] = useState<string | null>(null)
  const [ayudaAbierta, setAyudaAbierta] = useState(false)
  const idDemo = useId()

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isSubmitted, submitCount },
  } = useForm<EntradaIngreso, unknown, DatosIngreso>({
    resolver: zodResolver(esquema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { identificador: '', clave: '', recordar: false },
  })

  useEffect(() => {
    document.title = 'Ingresar · +Viajes'
  }, [])

  if (usuario) return <Navigate to={destinoPorRol(usuario.rol, desde)} replace />

  const campoIdentificador = register('identificador', {
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      // Formatea el RUT mientras se escribe (12345678k → 12.345.678-K); no toca correos
      const valor = e.target.value
      if (!PARECE_RUT.test(valor)) return
      const formateado = formatearRut(valor)
      if (formateado !== valor) setValue('identificador', formateado, { shouldValidate: isSubmitted })
    },
  })

  async function alEnviar(datos: DatosIngreso) {
    setErrorIngreso(null)
    try {
      const perfil = await ingresar(datos.identificador, datos.clave, datos.recordar)
      navegar(destinoPorRol(perfil.rol, desde), { replace: true })
    } catch (e) {
      setErrorIngreso(e instanceof ErrorAlmacenamiento ? e.message : 'El RUT/correo o la contraseña no coinciden.')
    }
  }

  const cantidadErrores = Object.keys(errors).length

  return (
    <div className="flex min-h-dvh flex-col bg-fondo p-3 sm:p-4 lg:grid lg:grid-cols-[1.15fr_1fr] lg:gap-4">
      <header className="sobre-oscuro relative h-[230px] shrink-0 overflow-hidden rounded-[26px] bg-[#0c0e2a] sm:h-[400px] lg:h-auto lg:min-h-[calc(100dvh-32px)]">
        <EscenaCarretera />
        {/* Velo arriba: el texto se lee aunque la escena pase por detrás */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#0c0e2a] via-[#0c0e2a]/70 to-transparent sm:h-48" />
        <div className="relative flex flex-col gap-4 p-6 sm:p-8">
          <Logo />
          <h1 className="max-w-[13ch] text-[26px] leading-[1.08] font-semibold tracking-tight text-white sm:text-[38px] lg:mt-4 lg:text-[44px]">
            Cada kilómetro, en tus manos.
          </h1>
        </div>
      </header>

      <main className="flex flex-1 items-center px-3 pt-8 pb-6 sm:px-6 lg:px-12 lg:py-12">
        <div className="mx-auto flex w-full max-w-[420px] flex-col gap-6">
          <div>
            <h2 className="text-[30px] leading-9 font-semibold tracking-tight sm:text-[34px] sm:leading-10">Bienvenido de vuelta</h2>
            <p className="mt-1 text-texto-2">Ingresa con tu RUT o el correo de la empresa.</p>
          </div>

          <form className="flex flex-col gap-4" onSubmit={handleSubmit(alEnviar)} noValidate>
            <CampoTexto
              etiqueta="RUT o correo"
              placeholder="12.345.678-5 o nombre@empresa.cl"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              error={errors.identificador?.message}
              {...campoIdentificador}
            />
            <CampoTexto
              etiqueta="Contraseña"
              type={mostrarClave ? 'text' : 'password'}
              autoComplete="current-password"
              enterKeyHint="go"
              error={errors.clave?.message}
              adorno={
                <Boton
                  variante="fantasma"
                  soloIcono
                  aria-label={mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={mostrarClave}
                  className="text-texto-2"
                  icono={
                    mostrarClave ? (
                      <EyeOff aria-hidden="true" size={20} strokeWidth={2} />
                    ) : (
                      <Eye aria-hidden="true" size={20} strokeWidth={2} />
                    )
                  }
                  onClick={() => setMostrarClave((v) => !v)}
                />
              }
              {...register('clave')}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <label className="flex min-h-tactil cursor-pointer items-center gap-2 text-sm text-etiqueta">
                <input type="checkbox" className="size-5 accent-primario" {...register('recordar')} />
                Recordarme
              </label>
              <button
                type="button"
                onClick={() => setAyudaAbierta(true)}
                className="flex min-h-tactil items-center text-sm font-semibold text-primario underline underline-offset-4 hover:text-primario-hover"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            {submitCount > 0 && cantidadErrores > 0 && (
              <Aviso tono="peligro">
                {cantidadErrores === 1 ? 'Revisa el campo marcado.' : `Revisa los ${cantidadErrores} campos marcados.`}
              </Aviso>
            )}
            {errorIngreso && <Aviso tono="peligro">{errorIngreso}</Aviso>}

            <Boton type="submit" anchoCompleto cargando={isSubmitting} textoCargando="Ingresando…">
              Ingresar
            </Boton>
          </form>

          <aside aria-labelledby={idDemo} className="rounded-tarjeta bg-superficie p-4 text-sm text-texto-2 shadow-tarjeta">
            <h3 id={idDemo} className="font-sans text-sm font-semibold text-etiqueta">
              Modo demostración
            </h3>
            <ul className="mt-2 flex flex-col gap-1">
              {CUENTAS_DEMO.map((c) => (
                <li key={c.correo}>
                  {/* Tocar una cuenta la deja escrita en el formulario (contraseña incluida) */}
                  <button
                    type="button"
                    onClick={() => {
                      setValue('identificador', c.correo, { shouldValidate: isSubmitted })
                      setValue('clave', CLAVE_DEMO, { shouldValidate: isSubmitted })
                    }}
                    className="flex min-h-tactil w-full items-center justify-between gap-3 rounded-input px-2 text-left hover:bg-segmento"
                  >
                    <span>
                      <span className="block text-xs text-texto-2">{c.etiqueta}</span>
                      <span className="font-medium text-texto">{c.correo}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-primario">Usar</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-1 px-2">
              Toca una cuenta para completar el ingreso. Contraseña: <span className="font-medium text-texto">{CLAVE_DEMO}</span>
            </p>
          </aside>

          <TarjetaInstalarApp className="lg:hidden" />
        </div>
      </main>

      <Modal
        abierto={ayudaAbierta}
        alCerrar={() => setAyudaAbierta(false)}
        titulo="¿Olvidaste tu contraseña?"
        tamano="confirmacion"
        acciones={<Boton onClick={() => setAyudaAbierta(false)}>Entendido</Boton>}
      >
        <div className="flex flex-col gap-3 text-sm text-texto">
          <p>
            El administrador restablece las contraseñas. Pídele una nueva y vuelve a ingresar con tu RUT
            o correo.
          </p>
          <p className="text-texto-2">
            En modo demostración todas las cuentas usan la contraseña <span className="font-semibold text-texto">{CLAVE_DEMO}</span>.
          </p>
        </div>
      </Modal>
    </div>
  )
}
