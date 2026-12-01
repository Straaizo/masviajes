import { Calculator, Pencil } from 'lucide-react'
import { useEffect, useState, type FocusEvent, type ReactNode, type Ref } from 'react'
import { CampoNumero, Insignia, ListaDesglose, type FilaDesglose } from '@/componentes/ui'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import { formatearNumeroCampo } from '@/lib/numero'
import type { ResultadoCobroViaje } from '@/lib/tarifas'
import type { Tarifa } from '@/tipos/modelo'

export interface CampoMontoManual {
  valor: number | null
  alCambiar: (valor: number | null) => void
  error?: string
  /** id del input (para enfocar el primer error) */
  id?: string
  ref?: Ref<HTMLInputElement>
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void
}

export interface TarjetaCalculoViajeProps {
  /** Resultado de `calcularCobroViaje` (src/lib/tarifas) */
  calculo: ResultadoCobroViaje
  /** Tarifa usada; null = sin tarifa (particular) */
  tarifa: Tarifa | null
  /** Datos con que se calculó; null = falta el dato (la línea muestra "—") */
  km: number | null
  minutos: number | null
  /** Para la línea "Tarifa pasajero · A. Soto" (tarifa fija) */
  nombrePasajero?: string
  /** conductor: "Mi comisión" · admin: "Valor conductor" */
  rol: 'conductor' | 'admin'
  /** 'lectura' quita enlaces y campos (detalles); default 'edicion' */
  modo?: 'edicion' | 'lectura'
  /** Campo "Pago Móvil" a mano: visible si el cobro manual es obligatorio (sin tarifa o pasajero fuera de lista) o con `editandoManual` */
  manual?: CampoMontoManual
  /** Campo del Valor a mano (solo con `editandoManual`) */
  valorManual?: CampoMontoManual
  /** Con tarifa: muestra los campos a mano ("Ingresar monto a mano" activo) */
  editandoManual?: boolean
  /** Enlace "Ingresar monto a mano" (con tarifa, en edición) */
  alEditarManual?: () => void
  /** Botón "Volver al cálculo" (con `editandoManual`) */
  alVolverCalculo?: () => void
  /** Pago Móvil guardado antes de editar (admin): "Antes $22.858" tachado si cambió */
  anterior?: number | null
  /** Aún no se elige empresa: no muestra "Monto manual" ni el campo; pide elegir la empresa */
  sinEmpresa?: boolean
  className?: string
}

const ESPERA_ANUNCIO = 500

/** Tarjeta tinta con Pago Móvil, desglose y Valor del conductor, calculados en vivo (spec 4.1). */
export function TarjetaCalculoViaje({
  calculo,
  tarifa,
  km,
  minutos,
  nombrePasajero,
  rol,
  modo = 'edicion',
  manual,
  valorManual,
  editandoManual = false,
  alEditarManual,
  alVolverCalculo,
  anterior,
  sinEmpresa = false,
  className,
}: TarjetaCalculoViajeProps) {
  const edicion = modo === 'edicion'
  const { desglose, comision } = calculo
  const esperaEmpresa = edicion && sinEmpresa
  const forzado = desglose.motivo_manual !== null && !esperaEmpresa
  const conCampos = edicion && !!manual && (forzado || editandoManual)
  const esManual = conCampos || (calculo.monto_manual && !esperaEmpresa)
  const incompleto =
    esperaEmpresa || (!esManual && tarifa !== null && (minutos === null || (tarifa.modelo === 'variable' && km === null)))
  const pagoMovil = incompleto ? null : calculo.pago_movil
  const valor = incompleto ? null : calculo.valor

  const nombreValor = rol === 'conductor' ? 'Lo que ganas' : 'Pago al conductor'
  const sufijoValor = comision.tipo === 'porcentaje' ? `${formatearNumeroCampo(comision.valor, 1)} %` : 'monto fijo'
  const anuncio = `Total del viaje ${pagoMovil === null ? 'sin calcular' : formatearCLP(pagoMovil)}, ${
    rol === 'conductor' ? 'lo que ganas' : 'pago al conductor'
  } ${valor === null ? 'sin calcular' : formatearCLP(valor)}`

  const [anunciado, setAnunciado] = useState(anuncio)
  useEffect(() => {
    if (!edicion) return
    const t = setTimeout(() => setAnunciado(anuncio), ESPERA_ANUNCIO)
    return () => clearTimeout(t)
  }, [anuncio, edicion])

  const filas = filasDesglose({ calculo, tarifa, km, minutos, nombrePasajero, esManual })
  const cambioAnterior = anterior !== undefined && anterior !== null && pagoMovil !== null && anterior !== pagoMovil

  return (
    <section
      aria-label="Cálculo del viaje"
      className={cn('sobre-oscuro flex flex-col gap-4 rounded-tarjeta bg-tinta p-5 text-white lg:p-6', className)}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-sans text-sm font-medium text-sobre-oscuro">Total del viaje</h2>
          {esManual && <Insignia className="bg-tinta-2 text-logo-mas">Precio manual</Insignia>}
        </div>
        {!conCampos && (
          <p
            aria-hidden={edicion || undefined}
            className={cn('cifras text-[32px] leading-10 font-bold lg:text-[40px] lg:leading-[48px]', pagoMovil === null && 'text-sobre-oscuro-2')}
          >
            {pagoMovil === null ? '—' : formatearCLP(pagoMovil)}
          </p>
        )}
        {cambioAnterior && (
          <p className="text-sm text-sobre-oscuro-2">
            <s>Antes {formatearCLP(anterior)}</s>
          </p>
        )}
        {incompleto && edicion && (
          <p className="text-sm text-sobre-oscuro">
            {esperaEmpresa ? 'Elige la empresa para calcular' : 'Ingresa km y hora de término para calcular'}
          </p>
        )}
      </div>

      {conCampos && manual && (
        <div className="flex flex-col gap-3">
          <CampoManualOscuro etiqueta="Monto cobrado al cliente" campo={manual} />
          {editandoManual && valorManual && (
            <CampoManualOscuro
              etiqueta={nombreValor}
              ayuda={`Vacío: se calcula (${sufijoValor})`}
              campo={valorManual}
              opcional
            />
          )}
        </div>
      )}

      <div className="border-t border-tinta-2 pt-4">
        <ListaDesglose sobreOscuro filas={filas} />
      </div>

      <div className="flex flex-col gap-2 border-t border-tinta-2 pt-4">
        <div className="flex items-baseline justify-between gap-4">
          <p className="flex flex-wrap items-center gap-2 text-sm text-sobre-oscuro">
            <span>
              {nombreValor} · {sufijoValor}
            </span>
            {calculo.valor_manual && <Insignia className="bg-tinta-2 text-logo-mas">Editado</Insignia>}
          </p>
          <p aria-hidden={edicion || undefined} className={cn('cifras text-xl font-semibold', valor === null && 'text-sobre-oscuro-2')}>
            {valor === null ? '—' : formatearCLP(valor)}
          </p>
        </div>
        {edicion && !esperaEmpresa && !forzado && !editandoManual && alEditarManual && (
          <BotonOscuro alPresionar={alEditarManual} icono={<Pencil aria-hidden="true" size={18} strokeWidth={2} />}>
            Ingresar monto a mano
          </BotonOscuro>
        )}
        {edicion && editandoManual && !forzado && alVolverCalculo && (
          <BotonOscuro alPresionar={alVolverCalculo} icono={<Calculator aria-hidden="true" size={18} strokeWidth={2} />}>
            Volver al cálculo
          </BotonOscuro>
        )}
      </div>

      {edicion && (
        <output aria-live="polite" className="sr-only">
          {anunciado}
        </output>
      )}
    </section>
  )
}

function BotonOscuro({ alPresionar, icono, children }: { alPresionar: () => void; icono: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={alPresionar}
      className="inline-flex min-h-tactil items-center gap-2 self-start rounded-input text-sm font-semibold text-white underline underline-offset-4 hover:text-logo-mas"
    >
      {icono}
      {children}
    </button>
  )
}

function CampoManualOscuro({
  etiqueta,
  ayuda,
  campo,
  opcional,
}: {
  etiqueta: string
  ayuda?: string
  campo: CampoMontoManual
  opcional?: boolean
}) {
  return (
    <CampoNumero
      ref={campo.ref}
      id={campo.id}
      etiqueta={etiqueta}
      opcional={opcional}
      prefijo="$"
      placeholder="0"
      enterKeyHint="next"
      valor={campo.valor}
      alCambiar={campo.alCambiar}
      onBlur={campo.onBlur}
      error={campo.error}
      ayuda={ayuda}
      className="[&_label]:text-sobre-oscuro [&_label_span]:text-sobre-oscuro-2 [&_p]:text-sobre-oscuro [&_p.text-peligro]:text-logo-mas"
    />
  )
}

function filasDesglose({
  calculo,
  tarifa,
  km,
  minutos,
  nombrePasajero,
  esManual,
}: {
  calculo: ResultadoCobroViaje
  tarifa: Tarifa | null
  km: number | null
  minutos: number | null
  nombrePasajero?: string
  esManual: boolean
}): FilaDesglose[] {
  const d = calculo.desglose
  const recargos: FilaDesglose[] = [
    { clave: 'peaje', etiqueta: 'Peaje', valor: formatearCLP(d.peaje), concepto: 'tag' },
    { clave: 'estacionamiento', etiqueta: 'Estacionamiento', valor: formatearCLP(d.estacionamiento), concepto: 'tag' },
  ]
  if (esManual || tarifa === null) return recargos

  const tiempo = (n: number | string) => <span className="cifras text-primario-oscuro">{n}</span>

  if (tarifa.modelo === 'variable') {
    const kmTexto = km === null ? null : formatearNumeroCampo(km, 1)
    return [
      { clave: 'bajada', etiqueta: 'Tarifa base', valor: formatearCLP(d.bajada) },
      {
        clave: 'km',
        etiqueta: (
          <>
            Km · <span className="cifras text-white">{kmTexto ?? '—'}</span> × {formatearCLP(tarifa.costo_km)}
          </>
        ),
        etiquetaAccesible:
          kmTexto === null ? `Kilómetros sin ingresar, ${tarifa.costo_km} pesos por kilómetro` : `${kmTexto} kilómetros por ${tarifa.costo_km} pesos`,
        valor: km === null ? '—' : formatearCLP(d.monto_km),
      },
      {
        clave: 'minutos',
        etiqueta: (
          <>
            Minutos · {tiempo(minutos ?? '—')} × {formatearCLP(tarifa.costo_minuto)}
          </>
        ),
        etiquetaAccesible:
          minutos === null ? `Minutos sin calcular, ${tarifa.costo_minuto} pesos por minuto` : `${minutos} minutos por ${tarifa.costo_minuto} pesos`,
        valor: minutos === null ? '—' : formatearCLP(d.monto_minutos),
      },
      ...recargos,
    ]
  }

  const extra = minutos === null ? null : d.minutos_cobrados
  return [
    {
      clave: 'pasajero',
      etiqueta: `Tarifa pasajero${nombrePasajero ? ` · ${nombrePasajero}` : ''}`,
      valor: formatearCLP(d.monto_pasajero),
    },
    {
      clave: 'extra',
      etiqueta:
        extra !== null && extra > 0 ? (
          <>
            Minutos extra · {tiempo(extra)} × {formatearCLP(tarifa.costo_minuto_extra)}
          </>
        ) : (
          <>
            Minutos extra · {tiempo(extra ?? '—')} ({tarifa.minutos_incluidos} incluidos)
          </>
        ),
      valor: extra === null ? '—' : formatearCLP(d.monto_minutos),
    },
    ...recargos,
  ]
}
