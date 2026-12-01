import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent'
import { ControlSegmentado, clasesEnlaceAccion } from '@/componentes/ui'
import { formatearCLP, formatearClpCompacto } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso } from '@/lib/periodo'

export interface DiaServicios {
  fecha: string
  total: number
  viajes: number
}

interface Punto {
  clave: string
  etiqueta: string
  detalle: string
  total: number
  viajes: number
  actual: boolean
}

type Agrupacion = 'dia' | 'semana'

const COLOR_BARRA = '#d6dae6'
const COLOR_ACTUAL = '#4b5fd6'
const COLOR_EJE = '#5e616c'
const COLOR_GRILLA = '#eef0f5'

function agrupar(dias: readonly DiaServicios[], agrupacion: Agrupacion, hoy: string): Punto[] {
  if (agrupacion === 'dia') {
    return dias.map((d) => ({
      clave: d.fecha,
      etiqueta: String(Number(d.fecha.slice(8))),
      detalle: fechaCorta(fechaDesdeIso(d.fecha)),
      total: d.total,
      viajes: d.viajes,
      actual: d.fecha === hoy,
    }))
  }
  const semanas: Punto[] = []
  for (const d of dias) {
    const dow = (fechaDesdeIso(d.fecha).getDay() + 6) % 7
    const ultima = semanas.at(-1)
    if (!ultima || dow === 0) {
      semanas.push({
        clave: d.fecha,
        etiqueta: `Sem ${semanas.length + 1}`,
        detalle: `Desde el ${fechaCorta(fechaDesdeIso(d.fecha))}`,
        total: d.total,
        viajes: d.viajes,
        actual: d.fecha === hoy,
      })
    } else {
      ultima.total += d.total
      ultima.viajes += d.viajes
      ultima.actual ||= d.fecha === hoy
    }
  }
  return semanas
}

function Detalle({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  const p = payload?.[0]?.payload as Punto | undefined
  if (!active || !p) return null
  return (
    <div className="rounded-input border border-borde bg-superficie px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold text-texto">{p.detalle}</p>
      <p className="cifras text-texto">{formatearCLP(p.total)}</p>
      <p className="text-texto-2">
        {p.viajes} {p.viajes === 1 ? 'viaje' : 'viajes'}
      </p>
    </div>
  )
}

/** "Servicios por día" (una serie, barras finas en tinta; hoy en primario) con alternativa en tabla. */
export function GraficoServicios({ dias, hoy, nombreMes }: { dias: readonly DiaServicios[]; hoy: string; nombreMes: string }) {
  const [agrupacion, setAgrupacion] = useState<Agrupacion>('dia')
  const [comoTabla, setComoTabla] = useState(false)
  const puntos = useMemo(() => agrupar(dias, agrupacion, hoy), [dias, agrupacion, hoy])
  const maximo = puntos.reduce<Punto | null>((m, p) => (!m || p.total > m.total ? p : m), null)
  const resumen = maximo && maximo.total > 0
    ? `Servicios por ${agrupacion === 'dia' ? 'día' : 'semana'} de ${nombreMes.toLowerCase()}: máximo ${formatearCLP(maximo.total)} ${agrupacion === 'dia' ? 'el' : 'en la semana del'} ${maximo.detalle.replace('Desde el ', '')}`
    : `Sin servicios en ${nombreMes.toLowerCase()}`

  // Con menos de 3 días con viajes el gráfico se ve vacío y parece un error: mejor decirlo
  const diasConViajes = dias.filter((d) => d.viajes > 0).length
  if (diasConViajes < 3) {
    return (
      <p className="rounded-input bg-segmento/60 px-4 py-6 text-center text-sm text-texto-2">
        {diasConViajes === 0
          ? `Aún no hay viajes completados en ${nombreMes.toLowerCase()}.`
          : `El mes recién empieza: el gráfico por día aparece desde el tercer día con viajes.`}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ControlSegmentado
          etiqueta="Agrupar por"
          opciones={[
            { valor: 'dia', etiqueta: 'Día' },
            { valor: 'semana', etiqueta: 'Semana' },
          ]}
          valor={agrupacion}
          alCambiar={setAgrupacion}
          className="w-44"
        />
        <button
          type="button"
          onClick={() => setComoTabla((t) => !t)}
          className={clasesEnlaceAccion}
        >
          {comoTabla ? 'Ver como gráfico' : 'Ver como tabla'}
        </button>
      </div>

      {comoTabla ? (
        <div className="max-h-72 overflow-y-auto rounded-input border border-borde">
          <table className="w-full text-sm">
            <caption className="sr-only">{resumen}</caption>
            <thead className="sticky top-0 bg-fondo text-left text-etiqueta">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  {agrupacion === 'dia' ? 'Día' : 'Semana'}
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Viajes
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {puntos.map((p) => (
                <tr key={p.clave}>
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    {p.detalle}
                  </th>
                  <td className="px-3 py-2 text-right tabular-nums">{p.viajes}</td>
                  <td className="cifras px-3 py-2 text-right">{formatearCLP(p.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div role="img" aria-label={resumen} className="h-60 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={puntos} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={agrupacion === 'dia' ? '25%' : '35%'}>
              <CartesianGrid vertical={false} stroke={COLOR_GRILLA} />
              <XAxis
                dataKey="etiqueta"
                tickLine={false}
                axisLine={{ stroke: COLOR_GRILLA }}
                tick={{ fill: COLOR_EJE, fontSize: 12 }}
                interval={agrupacion === 'dia' ? 4 : 0}
              />
              <YAxis
                width={64}
                tickLine={false}
                axisLine={false}
                tick={{ fill: COLOR_EJE, fontSize: 12 }}
                tickFormatter={(n: number) => formatearClpCompacto(n)}
              />
              <Tooltip content={Detalle} cursor={{ fill: '#e8ebf0', opacity: 0.6 }} isAnimationActive={false} />
              <Bar dataKey="total" radius={[6, 6, 2, 2]} maxBarSize={agrupacion === 'dia' ? 14 : 48} isAnimationActive={false}>
                {puntos.map((p) => (
                  <Cell key={p.clave} fill={p.actual ? COLOR_ACTUAL : COLOR_BARRA} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-texto-2" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: COLOR_BARRA }} />
          Servicios completados
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: COLOR_ACTUAL }} />
          {agrupacion === 'dia' ? 'Hoy' : 'Semana actual'}
        </span>
      </p>
    </div>
  )
}
