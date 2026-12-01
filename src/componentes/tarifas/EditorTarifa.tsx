import { zodResolver } from '@hookform/resolvers/zod'
import { Check, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Controller, useFieldArray, useForm, useWatch, type FieldErrors } from 'react-hook-form'
import { z } from 'zod'
import {
  Aviso,
  Boton,
  CampoNumero,
  CampoTexto,
  ControlSegmentado,
  Interruptor,
  notificar,
  Tarjeta,
} from '@/componentes/ui'
import { useConfiguracion } from '@/datos/consultas'
import type { DatosTarifa } from '@/datos/repositorio'
import { hoyIso } from '@/lib/periodo'
import { normalizar } from '@/lib/texto'
import type { Empresa, Tarifa } from '@/tipos/modelo'
import { SimuladorTarifa } from './SimuladorTarifa'

const MONTO = 'Ingresa un monto de $0 o más'
const montoOpcional = z.number().nullable()

function crearEsquema(otras: readonly Tarifa[], idActual: string | undefined) {
  return z
    .object({
      nombre: z.string().trim().min(1, 'Ponle un nombre a la tarifa'),
      modelo: z.enum(['variable', 'fija_pasajero']),
      bajada: montoOpcional,
      costo_km: montoOpcional,
      costo_minuto: montoOpcional,
      con_rango: z.boolean(),
      pasajeros_min: montoOpcional,
      pasajeros_max: montoOpcional,
      minutos_incluidos: montoOpcional,
      costo_minuto_extra: montoOpcional,
      pasajeros: z.array(z.object({ nombre_pasajero: z.string(), monto: montoOpcional })),
      comision_tipo: z.enum(['porcentaje', 'monto']),
      comision_valor: montoOpcional,
      vigente_desde: z.string().min(1, 'Indica desde cuándo rige'),
      vigente_hasta: z.string(),
      activa: z.boolean(),
    })
    .superRefine((v, ctx) => {
      const error = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message })
      if (v.modelo === 'variable') {
        for (const c of ['bajada', 'costo_km', 'costo_minuto'] as const) if (v[c] === null || v[c] < 0) error([c], MONTO)
        if (v.con_rango) {
          const desde = v.pasajeros_min ?? 1
          const hasta = v.pasajeros_max
          if (v.pasajeros_min === null || v.pasajeros_min < 1) error(['pasajeros_min'], 'Indica desde cuántos pasajeros')
          if (hasta === null) error(['pasajeros_max'], 'Indica hasta cuántos pasajeros')
          else if (hasta < desde) error(['pasajeros_max'], '«Hasta» debe ser mayor o igual a «Desde»')
          else if (v.activa) {
            const traslape = otras.find(
              (t) =>
                t.id !== idActual &&
                t.activa &&
                t.modelo === 'variable' &&
                (t.pasajeros_min !== null || t.pasajeros_max !== null) &&
                desde <= (t.pasajeros_max ?? Number.POSITIVE_INFINITY) &&
                hasta >= (t.pasajeros_min ?? 1),
            )
            if (traslape && traslape.modelo === 'variable')
              error(
                ['pasajeros_max'],
                `Se traslapa con «${traslape.nombre}» (${traslape.pasajeros_min ?? 1} a ${traslape.pasajeros_max ?? 'más'}). Ajusta el rango.`,
              )
          }
        }
      } else {
        if (v.minutos_incluidos === null || v.minutos_incluidos < 0) error(['minutos_incluidos'], 'Ingresa los minutos incluidos')
        if (v.costo_minuto_extra === null || v.costo_minuto_extra < 0) error(['costo_minuto_extra'], MONTO)
        if (v.pasajeros.length === 0) error(['pasajeros'], 'Agrega al menos un pasajero')
        const vistos = new Set<string>()
        v.pasajeros.forEach((p, i) => {
          const clave = normalizar(p.nombre_pasajero)
          if (!clave) error(['pasajeros', i, 'nombre_pasajero'], 'Ingresa el nombre del pasajero')
          else if (vistos.has(clave)) error(['pasajeros', i, 'nombre_pasajero'], 'Este pasajero ya está en la lista')
          vistos.add(clave)
          if (p.monto === null || p.monto <= 0) error(['pasajeros', i, 'monto'], 'Ingresa un monto mayor que $0')
        })
      }
      if (v.comision_tipo === 'porcentaje' && v.comision_valor !== null && (v.comision_valor < 0 || v.comision_valor > 100))
        error(['comision_valor'], 'El porcentaje debe estar entre 0 y 100')
      if (v.comision_tipo === 'monto' && (v.comision_valor === null || v.comision_valor < 0)) error(['comision_valor'], MONTO)
      if (v.vigente_hasta && v.vigente_hasta < v.vigente_desde)
        error(['vigente_hasta'], 'La fecha de término debe ser posterior al inicio')
    })
}

type Valores = z.infer<ReturnType<typeof crearEsquema>>

function valoresIniciales(t: Tarifa | undefined): Valores {
  return {
    nombre: t?.nombre ?? '',
    modelo: t?.modelo ?? 'variable',
    bajada: t?.modelo === 'variable' ? t.bajada : 2000,
    costo_km: t?.modelo === 'variable' ? t.costo_km : null,
    costo_minuto: t?.modelo === 'variable' ? t.costo_minuto : null,
    con_rango: t?.modelo === 'variable' && (t.pasajeros_min !== null || t.pasajeros_max !== null),
    pasajeros_min: t?.modelo === 'variable' ? t.pasajeros_min : null,
    pasajeros_max: t?.modelo === 'variable' ? t.pasajeros_max : null,
    minutos_incluidos: t?.modelo === 'fija_pasajero' ? t.minutos_incluidos : 45,
    costo_minuto_extra: t?.modelo === 'fija_pasajero' ? t.costo_minuto_extra : 230,
    pasajeros: t?.modelo === 'fija_pasajero' ? t.pasajeros.map((p) => ({ ...p })) : [],
    comision_tipo: t?.comision_conductor_tipo ?? 'porcentaje',
    comision_valor: t?.comision_conductor_valor ?? null,
    vigente_desde: t?.vigente_desde ?? hoyIso(),
    vigente_hasta: t?.vigente_hasta ?? '',
    activa: t?.activa ?? true,
  }
}

/** Convierte el formulario en los datos de la tarifa (también sirve de borrador para el simulador). */
function aDatos(v: Valores, empresaId: string): DatosTarifa {
  const base = {
    empresa_id: empresaId,
    nombre: v.nombre.trim(),
    activa: v.activa,
    vigente_desde: v.vigente_desde,
    vigente_hasta: v.vigente_hasta || null,
    comision_conductor_tipo: v.comision_tipo,
    comision_conductor_valor: v.comision_valor,
  }
  if (v.modelo === 'variable') {
    return {
      ...base,
      modelo: 'variable',
      bajada: v.bajada ?? 0,
      costo_km: v.costo_km ?? 0,
      costo_minuto: v.costo_minuto ?? 0,
      pasajeros_min: v.con_rango ? v.pasajeros_min : null,
      pasajeros_max: v.con_rango ? v.pasajeros_max : null,
    }
  }
  return {
    ...base,
    modelo: 'fija_pasajero',
    minutos_incluidos: v.minutos_incluidos ?? 0,
    costo_minuto_extra: v.costo_minuto_extra ?? 0,
    pasajeros: v.pasajeros.map((p) => ({ nombre_pasajero: p.nombre_pasajero.trim(), monto: p.monto ?? 0 })),
  }
}

export interface EditorTarifaProps {
  /** Tarifa a editar; sin ella, nueva */
  tarifa?: Tarifa
  empresa: Empresa
  /** Las demás tarifas de la empresa (traslape de rangos) */
  otrasTarifas: readonly Tarifa[]
  /** Guarda (crearTarifa / editarTarifa). Lanza ErrorNegocio con mensaje para mostrar */
  alGuardar: (datos: DatosTarifa) => Promise<void>
  alCancelar: () => void
}

/** Editor de tarifas con simulador en vivo (spec UX §4.6). */
export function EditorTarifa({ tarifa, empresa, otrasTarifas, alGuardar, alCancelar }: EditorTarifaProps) {
  const id = useId()
  const config = useConfiguracion()
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)
  const [cantidadErrores, setCantidadErrores] = useState(0)
  const {
    control,
    register,
    handleSubmit,
    setValue,
    setFocus,
    getValues,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<Valores>({
    resolver: zodResolver(crearEsquema(otrasTarifas, tarifa?.id)),
    defaultValues: valoresIniciales(tarifa),
    mode: 'onBlur',
    reValidateMode: 'onChange',
  })
  const { fields, append, remove, insert } = useFieldArray({ control, name: 'pasajeros' })
  const v = useWatch({ control }) as Valores
  const borrador = { ...aDatos(v, empresa.id), id: tarifa?.id ?? 'borrador' } as Tarifa

  const poner = <K extends keyof Valores>(campo: K, valor: Valores[K]) =>
    setValue(campo, valor as never, { shouldDirty: true, shouldValidate: isSubmitted })

  function agregarPasajero() {
    append({ nombre_pasajero: '', monto: null })
    window.setTimeout(() => setFocus(`pasajeros.${fields.length}.nombre_pasajero`), 0)
  }

  function quitarPasajero(i: number) {
    const fila = getValues(`pasajeros.${i}`)
    remove(i)
    notificar({
      texto: `Pasajero quitado${fila.nombre_pasajero ? ` · ${fila.nombre_pasajero}` : ''}`,
      accion: { texto: 'Deshacer', alPresionar: () => insert(i, fila) },
    })
  }

  function alInvalido(e: FieldErrors<Valores>) {
    setCantidadErrores(Object.keys(e).length)
  }

  async function guardar(valores: Valores) {
    setErrorGuardar(null)
    setCantidadErrores(0)
    try {
      await alGuardar(aDatos(valores, empresa.id))
    } catch (e) {
      console.error('No se pudo guardar la tarifa', e)
      setErrorGuardar(e instanceof Error && e.message ? e.message : 'Intenta de nuevo.')
    }
  }

  const esFija = v.modelo === 'fija_pasajero'
  const pctDefecto = config?.comision_conductor_pct_defecto ?? 20

  const simulador = <SimuladorTarifa key={v.modelo} tarifas={[borrador]} borrador={borrador} />

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      <form noValidate onSubmit={handleSubmit(guardar, alInvalido)} aria-label={tarifa ? 'Editar tarifa' : 'Nueva tarifa'} className="flex min-w-0 flex-col gap-4 lg:col-span-7">
        <Seccion titulo="Datos de la tarifa">
          <CampoTexto etiqueta="Nombre de la tarifa" placeholder="Ej.: Oficina central" error={errors.nombre?.message} {...register('nombre')} />
          <ControlSegmentado
            etiqueta="Modelo"
            opciones={[
              { valor: 'variable', etiqueta: 'Variable' },
              { valor: 'fija_pasajero', etiqueta: 'Fija por pasajero' },
            ]}
            valor={v.modelo}
            alCambiar={(m) => poner('modelo', m)}
          />
        </Seccion>

        {!esFija ? (
          <Seccion titulo="Variable" descripcion="Tarifa base + km × costo por km + minutos × costo por minuto + peaje + estacionamiento.">
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ['bajada', 'Tarifa base'],
                  ['costo_km', 'Costo por km'],
                  ['costo_minuto', 'Costo por minuto'],
                ] as const
              ).map(([campo, etiqueta]) => (
                <Controller
                  key={campo}
                  control={control}
                  name={campo}
                  render={({ field }) => (
                    <CampoNumero
                      id={`${id}-${campo}`}
                      ref={field.ref}
                      etiqueta={etiqueta}
                      prefijo="$"
                      valor={field.value}
                      alCambiar={field.onChange}
                      onBlur={field.onBlur}
                      min={0}
                      error={errors[campo]?.message}
                    />
                  )}
                />
              ))}
            </div>
            <Interruptor
              etiqueta="Aplicar solo a un rango de pasajeros"
              descripcion="Para variantes como «1 a 4» y «5 a 7 pasajeros»."
              activo={v.con_rango}
              alCambiar={(a) => poner('con_rango', a)}
            />
            {v.con_rango && (
              <div className="grid grid-cols-2 gap-3">
                <Controller
                  control={control}
                  name="pasajeros_min"
                  render={({ field }) => (
                    <CampoNumero
                      ref={field.ref}
                      etiqueta="Desde"
                      unidad="pas."
                      valor={field.value}
                      alCambiar={field.onChange}
                      onBlur={field.onBlur}
                      min={1}
                      error={errors.pasajeros_min?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="pasajeros_max"
                  render={({ field }) => (
                    <CampoNumero
                      ref={field.ref}
                      etiqueta="Hasta"
                      unidad="pas."
                      valor={field.value}
                      alCambiar={field.onChange}
                      onBlur={field.onBlur}
                      min={1}
                      error={errors.pasajeros_max?.message}
                    />
                  )}
                />
              </div>
            )}
          </Seccion>
        ) : (
          <Seccion titulo="Fija por pasajero" descripcion="Monto del pasajero + minutos extra × costo + peaje + estacionamiento.">
            <div className="grid grid-cols-2 gap-3">
              <Controller
                control={control}
                name="minutos_incluidos"
                render={({ field }) => (
                  <CampoNumero
                    ref={field.ref}
                    etiqueta="Minutos incluidos"
                    unidad="min"
                    valor={field.value}
                    alCambiar={field.onChange}
                    onBlur={field.onBlur}
                    min={0}
                    error={errors.minutos_incluidos?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="costo_minuto_extra"
                render={({ field }) => (
                  <CampoNumero
                    ref={field.ref}
                    etiqueta="Minuto extra"
                    prefijo="$"
                    valor={field.value}
                    alCambiar={field.onChange}
                    onBlur={field.onBlur}
                    min={0}
                    error={errors.costo_minuto_extra?.message}
                  />
                )}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold">Pasajeros ({fields.length})</h3>
              <Boton variante="secundario" tamano="normal" icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} onClick={agregarPasajero}>
                Agregar pasajero
              </Boton>
            </div>
            {fields.length > 0 ? (
              <table className="w-full table-fixed border-separate border-spacing-y-2">
                <caption className="sr-only">Pasajeros de la tarifa y su monto fijo</caption>
                <thead>
                  <tr className="text-left text-sm text-etiqueta">
                    <th scope="col" className="font-medium">
                      Nombre del pasajero
                    </th>
                    <th scope="col" className="w-[38%] pl-2 font-medium">
                      Monto
                    </th>
                    <th scope="col" className="w-12">
                      <span className="sr-only">Quitar</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((f, i) => (
                    <tr key={f.id} className="align-top">
                      <td>
                        <CampoTexto
                          etiqueta={`Nombre del pasajero ${i + 1}`}
                          ocultarEtiqueta
                          placeholder="Ej.: Ana Castro"
                          autoComplete="off"
                          error={errors.pasajeros?.[i]?.nombre_pasajero?.message}
                          {...register(`pasajeros.${i}.nombre_pasajero`)}
                        />
                      </td>
                      <td className="pl-2">
                        <Controller
                          control={control}
                          name={`pasajeros.${i}.monto`}
                          render={({ field }) => (
                            <CampoNumero
                              ref={field.ref}
                              etiqueta={`Monto del pasajero ${i + 1}`}
                              ocultarEtiqueta
                              prefijo="$"
                              valor={field.value}
                              alCambiar={field.onChange}
                              onBlur={field.onBlur}
                              min={0}
                              error={errors.pasajeros?.[i]?.monto?.message}
                            />
                          )}
                        />
                      </td>
                      <td className="pl-1">
                        <Boton
                          soloIcono
                          variante="fantasma"
                          aria-label={`Quitar pasajero ${i + 1}`}
                          icono={<Trash2 aria-hidden="true" size={20} strokeWidth={2} />}
                          onClick={() => quitarPasajero(i)}
                          className="mt-1 text-peligro hover:bg-peligro-suave"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="rounded-input border border-dashed border-borde-input p-4 text-center text-sm text-texto-2">
                Aún no hay pasajeros en la lista.
              </p>
            )}
            {errors.pasajeros?.root?.message || errors.pasajeros?.message ? (
              <p role="alert" className="text-sm font-medium text-peligro">
                {errors.pasajeros?.root?.message ?? errors.pasajeros?.message}
              </p>
            ) : null}
          </Seccion>
        )}

        <Seccion titulo="Comisión del conductor">
          <ControlSegmentado
            etiqueta="Tipo de comisión"
            opciones={[
              { valor: 'porcentaje', etiqueta: 'Porcentaje' },
              { valor: 'monto', etiqueta: 'Monto fijo' },
            ]}
            valor={v.comision_tipo}
            alCambiar={(t) => poner('comision_tipo', t)}
          />
          <Controller
            control={control}
            name="comision_valor"
            render={({ field }) => (
              <CampoNumero
                ref={field.ref}
                etiqueta={v.comision_tipo === 'porcentaje' ? 'Comisión' : 'Monto por viaje'}
                opcional={v.comision_tipo === 'porcentaje'}
                unidad={v.comision_tipo === 'porcentaje' ? '%' : undefined}
                prefijo={v.comision_tipo === 'monto' ? '$' : undefined}
                decimales={v.comision_tipo === 'porcentaje' ? 1 : 0}
                placeholder={v.comision_tipo === 'porcentaje' ? String(pctDefecto) : undefined}
                ayuda={v.comision_tipo === 'porcentaje' ? `Por defecto: ${pctDefecto} % (Configuración)` : 'Se paga este monto por cada viaje.'}
                valor={field.value}
                alCambiar={field.onChange}
                onBlur={field.onBlur}
                min={0}
                error={errors.comision_valor?.message}
                className="sm:max-w-60"
              />
            )}
          />
        </Seccion>

        <Seccion titulo="Vigencia">
          <div className="grid grid-cols-2 gap-3">
            <CampoTexto etiqueta="Desde" type="date" error={errors.vigente_desde?.message} {...register('vigente_desde')} />
            <CampoTexto etiqueta="Hasta" type="date" opcional error={errors.vigente_hasta?.message} {...register('vigente_hasta')} />
          </div>
          <Interruptor
            etiqueta="Activa"
            descripcion="Solo las tarifas activas se sugieren en viajes nuevos."
            activo={v.activa}
            alCambiar={(a) => poner('activa', a)}
          />
        </Seccion>

        {cantidadErrores > 0 && (
          <Aviso tono="peligro">{cantidadErrores === 1 ? 'Revisa el campo marcado' : `Revisa los ${cantidadErrores} campos marcados`}</Aviso>
        )}
        {errorGuardar && (
          <Aviso tono="peligro" titulo="No pudimos guardar. Tus datos siguen aquí; intenta de nuevo.">
            {errorGuardar}
          </Aviso>
        )}

        <details className="group rounded-tarjeta bg-superficie shadow-tarjeta lg:hidden">
          <summary className="flex min-h-14 cursor-pointer items-center gap-2 px-4 font-semibold">
            <ChevronRight aria-hidden="true" size={20} strokeWidth={2} className="transition-transform group-open:rotate-90" />
            Probar esta tarifa
          </summary>
          <div className="border-t border-borde p-4">{simulador}</div>
        </details>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Boton variante="secundario" onClick={alCancelar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={isSubmitting} textoCargando="Guardando…" icono={<Check aria-hidden="true" size={20} strokeWidth={2} />}>
            Guardar tarifa
          </Boton>
        </div>
      </form>

      <aside aria-labelledby={`${id}-sim`} className="hidden lg:sticky lg:top-24 lg:col-span-5 lg:block">
        <Tarjeta className="flex flex-col gap-4 p-5">
          <div>
            <h2 id={`${id}-sim`} className="text-lg font-bold">
              Simulador
            </h2>
            <p className="text-sm text-texto-2">Usa los valores que estás editando, aún sin guardar.</p>
          </div>
          {simulador}
        </Tarjeta>
      </aside>
    </div>
  )
}

function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <Tarjeta className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <h2 className="text-lg font-bold">{titulo}</h2>
        {descripcion && <p className="mt-0.5 text-sm text-texto-2">{descripcion}</p>}
      </div>
      {children}
    </Tarjeta>
  )
}
