import { useState } from 'react'
import { CampoNumero, CampoSelect, Stepper } from '@/componentes/ui'
import { TarjetaCalculoViaje } from '@/componentes/viaje'
import { useConfiguracion } from '@/datos/consultas'
import { CONFIGURACION_DEFECTO } from '@/datos/semilla'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import { calcularCobroViaje, tarifaCubrePasajeros } from '@/lib/tarifas'
import type { Configuracion, Tarifa } from '@/tipos/modelo'

const OTRO = '__otro__'

export interface SimuladorTarifaProps {
  /** Tarifas de la empresa (para elegir y comparar) */
  tarifas: readonly Tarifa[]
  /** Tarifa elegida al abrir */
  tarifaInicial?: string
  /** Editor: valores no guardados (se simula esta y no se muestra el selector) */
  borrador?: Tarifa
  className?: string
}

interface Entradas {
  km: number | null
  minutos: number | null
  peaje: number | null
  estacionamiento: number | null
  pasajeros: number
  pasajero: string
}

function cobro(tarifa: Tarifa, e: Entradas, config: Pick<Configuracion, 'comision_conductor_pct_defecto'>) {
  return calcularCobroViaje({
    tarifa,
    config,
    km: e.km ?? 0,
    minutos: e.minutos ?? 0,
    peaje: e.peaje ?? 0,
    estacionamiento: e.estacionamiento ?? 0,
    nombre_pasajero: tarifa.modelo === 'fija_pasajero' ? (e.pasajero === OTRO ? '' : e.pasajero) : undefined,
  })
}

/**
 * Simulador (spec UX §4.6): km, minutos, peaje, estacionamiento y pasajeros → Pago Móvil y Valor con
 * `calcularCobroViaje`, mostrado en `TarjetaCalculoViaje modo="lectura"`; "Comparar con" otra tarifa.
 */
export function SimuladorTarifa({ tarifas, tarifaInicial, borrador, className }: SimuladorTarifaProps) {
  const config = useConfiguracion() ?? CONFIGURACION_DEFECTO
  const [elegida, setElegida] = useState(tarifaInicial ?? tarifas[0]?.id ?? '')
  const [comparar, setComparar] = useState('')
  const tarifa = borrador ?? tarifas.find((t) => t.id === elegida) ?? tarifas[0]
  const fija = tarifa?.modelo === 'fija_pasajero'
  const [entradas, setEntradas] = useState<Entradas>(() => ({
    km: 18.4,
    minutos: tarifa?.modelo === 'fija_pasajero' ? 58 : 32,
    peaje: 1850,
    estacionamiento: 0,
    pasajeros: 3,
    pasajero: tarifa?.modelo === 'fija_pasajero' ? (tarifa.pasajeros[0]?.nombre_pasajero ?? OTRO) : '',
  }))
  const poner = <K extends keyof Entradas>(k: K, v: Entradas[K]) => setEntradas((e) => ({ ...e, [k]: v }))

  if (!tarifa) return null

  const listaPasajeros = tarifa.modelo === 'fija_pasajero' ? tarifa.pasajeros.filter((p) => p.nombre_pasajero.trim()) : []
  const pasajero =
    fija && (entradas.pasajero === OTRO || listaPasajeros.some((p) => p.nombre_pasajero === entradas.pasajero))
      ? entradas.pasajero
      : (listaPasajeros[0]?.nombre_pasajero ?? OTRO)
  const datos = { ...entradas, pasajero }
  const calculo = cobro(tarifa, datos, config)
  const fueraDeRango = tarifa.modelo === 'variable' && !tarifaCubrePasajeros(tarifa, entradas.pasajeros)
  const otras = tarifas.filter((t) => t.id !== tarifa.id)
  const tarifaComparada = otras.find((t) => t.id === comparar)
  const calculoComparado = tarifaComparada ? cobro(tarifaComparada, datos, config) : null

  function elegir(id: string) {
    setElegida(id)
    const nueva = tarifas.find((t) => t.id === id)
    if (nueva?.modelo === 'fija_pasajero') {
      setEntradas((e) => ({ ...e, minutos: e.minutos ?? 58, pasajero: nueva.pasajeros[0]?.nombre_pasajero ?? OTRO }))
    }
    if (comparar === id) setComparar('')
  }

  const diferencia =
    calculoComparado?.pago_movil != null && calculo.pago_movil != null ? calculoComparado.pago_movil - calculo.pago_movil : null

  return (
    <section aria-label="Simulador de tarifa" className={cn('flex flex-col gap-4', className)}>
      {!borrador && tarifas.length > 1 && (
        <CampoSelect
          etiqueta="Tarifa"
          opciones={tarifas.map((t) => ({ valor: t.id, etiqueta: t.nombre, detalle: t.activa ? undefined : 'Inactiva' }))}
          valor={tarifa.id}
          alCambiar={elegir}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        {fija ? (
          <CampoSelect
            etiqueta="Pasajero"
            className="col-span-2"
            opciones={[
              ...listaPasajeros.map((p) => ({ valor: p.nombre_pasajero, etiqueta: p.nombre_pasajero, detalle: formatearCLP(p.monto) })),
              { valor: OTRO, etiqueta: 'Otro (manual)' },
            ]}
            valor={pasajero}
            alCambiar={(v) => poner('pasajero', v)}
          />
        ) : (
          <CampoNumero etiqueta="Km" valor={entradas.km} alCambiar={(v) => poner('km', v)} decimales={1} unidad="km" min={0} />
        )}
        <CampoNumero etiqueta="Minutos" valor={entradas.minutos} alCambiar={(v) => poner('minutos', v)} unidad="min" min={0} />
        <CampoNumero etiqueta="Peaje" prefijo="$" valor={entradas.peaje} alCambiar={(v) => poner('peaje', v)} min={0} />
        <CampoNumero
          etiqueta="Estacionamiento"
          prefijo="$"
          valor={entradas.estacionamiento}
          alCambiar={(v) => poner('estacionamiento', v)}
          min={0}
        />
        {!fija && (
          <Stepper
            etiqueta="Pasajeros"
            className="col-span-2"
            valor={entradas.pasajeros}
            alCambiar={(v) => poner('pasajeros', v)}
            min={1}
            max={15}
            etiquetaQuitar="Quitar un pasajero"
            etiquetaAgregar="Agregar un pasajero"
            ayuda={
              fueraDeRango && tarifa.modelo === 'variable'
                ? `Esta tarifa es para ${tarifa.pasajeros_min ?? 1} a ${tarifa.pasajeros_max ?? '∞'} pasajeros.`
                : undefined
            }
          />
        )}
      </div>

      <TarjetaCalculoViaje
        calculo={calculo}
        tarifa={tarifa}
        km={fija ? null : entradas.km}
        minutos={entradas.minutos}
        nombrePasajero={fija && pasajero !== OTRO ? pasajero : undefined}
        rol="admin"
        modo="lectura"
      />
      {calculo.pago_movil === null && (
        <p className="text-sm text-texto-2">Con un pasajero fuera de la lista, el conductor ingresa el monto a mano.</p>
      )}

      {!borrador && otras.length > 0 && (
        <div className="flex flex-col gap-2">
          <CampoSelect
            etiqueta="Comparar con"
            placeholder="Elige otra tarifa"
            opciones={otras.map((t) => ({ valor: t.id, etiqueta: t.nombre }))}
            valor={comparar || null}
            alCambiar={setComparar}
          />
          {tarifaComparada && calculoComparado && (
            <p aria-live="polite" className="text-sm text-texto">
              <span className="font-semibold">{tarifaComparada.nombre}:</span>{' '}
              <span className="cifras">{calculoComparado.pago_movil === null ? 'precio a mano' : formatearCLP(calculoComparado.pago_movil)}</span>
              {diferencia !== null && (
                <span className="cifras text-texto-2">
                  {' '}
                  · {diferencia >= 0 ? '+' : '−'}
                  {formatearCLP(Math.abs(diferencia))} vs. {tarifa.nombre}
                </span>
              )}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
