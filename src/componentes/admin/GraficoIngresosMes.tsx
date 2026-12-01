import { useState } from 'react'
import type { TotalMes } from '@/datos/consultas'
import { cn } from '@/lib/cn'
import { formatearCLP, formatearClpCompacto } from '@/lib/formato'
import { nombrePeriodo, periodoActual } from '@/lib/periodo'

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const corto = (periodo: string) => MESES_CORTOS[Number(periodo.slice(5, 7)) - 1] ?? periodo

/** Escala redonda del eje (1, 2, 2,5 o 5 × 10ⁿ) para 4 tramos. */
function techo(maximo: number): number {
  if (maximo <= 0) return 4
  const paso = maximo / 4
  const base = 10 ** Math.floor(Math.log10(paso))
  const factor = [1, 2, 2.5, 5, 10].find((f) => f * base >= paso) ?? 10
  return factor * base * 4
}

export interface GraficoIngresosMesProps {
  meses: readonly TotalMes[]
  /** Mes destacado (el que se está viendo) */
  seleccionado: string
  /** Al tocar una barra: cambia el mes del resumen */
  alElegir?: (periodo: string) => void
}

/**
 * Barras de ingresos por mes: el mes seleccionado va en cobalto y muestra su detalle;
 * al pasar el mouse se ve el detalle de otro mes sin cambiar el resumen.
 */
export function GraficoIngresosMes({ meses, seleccionado, alElegir }: GraficoIngresosMesProps) {
  const [encima, setEncima] = useState<string | null>(null)
  const max = techo(Math.max(...meses.map((m) => m.total)))
  const visto = meses.find((m) => m.periodo === (encima ?? seleccionado)) ?? meses.at(-1)
  const indice = visto ? meses.indexOf(visto) : -1

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-texto-2">Servicios de {visto ? nombrePeriodo(visto.periodo).toLowerCase() : '—'}</p>
          <p className="cifras text-[30px] leading-9 font-semibold">{formatearCLP(visto?.total ?? 0)}</p>
        </div>
        {visto && (
          <dl className="flex gap-5 text-sm">
            <div>
              <dt className="text-texto-2">Viajes</dt>
              <dd className="cifras font-semibold">{visto.viajes}</dd>
            </div>
            <div>
              <dt className="text-texto-2">Combustible</dt>
              <dd className="cifras font-semibold text-combustible">−{formatearCLP(visto.combustible)}</dd>
            </div>
          </dl>
        )}
      </div>

      <div className="grid grid-cols-[48px_minmax(0,1fr)] gap-2">
        <div aria-hidden="true" className="flex h-56 flex-col justify-between pb-0 text-right text-xs text-texto-2">
          {[4, 3, 2, 1, 0].map((k) => (
            <span key={k} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {formatearClpCompacto((max * k) / 4).replace(' ', '')}
            </span>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <div
            role="group"
            aria-label="Servicios por mes"
            className="flex h-56 items-end gap-2 border-b border-borde bg-[repeating-linear-gradient(0deg,transparent_0,transparent_calc(25%-1px),var(--color-segmento)_calc(25%-1px),var(--color-segmento)_25%)] px-1 sm:gap-4"
            onPointerLeave={() => setEncima(null)}
          >
            {meses.map((m, i) => {
              const activo = i === indice
              return (
                <button
                  key={m.periodo}
                  type="button"
                  aria-pressed={m.periodo === seleccionado}
                  aria-label={`${nombrePeriodo(m.periodo)}: ${formatearCLP(m.total)}, ${m.viajes} viajes`}
                  onPointerEnter={() => setEncima(m.periodo)}
                  onFocus={() => setEncima(m.periodo)}
                  onBlur={() => setEncima(null)}
                  onClick={() => alElegir?.(m.periodo)}
                  className="group flex h-full flex-1 flex-col items-center justify-end rounded-t-xl"
                >
                  {/* La cifra sobre la barra destacada: el mes en curso puede ser muy chico para verse */}
                  {activo && (
                    <span className="cifras mb-1 text-xs font-semibold whitespace-nowrap text-primario">
                      {formatearClpCompacto(m.total).replace(' ', '')}
                    </span>
                  )}
                  <span
                    className={cn(
                      'block w-full max-w-16 rounded-t-[12px] rounded-b-[6px] transition-[background-color,height] duration-500 ease-out',
                      activo ? 'bg-primario' : 'bg-[#d6dae6] group-hover:bg-[#b9c1ef]',
                      m.total === 0 && 'min-h-1',
                    )}
                    style={{ height: `${Math.max(0, (m.total / max) * 100)}%` }}
                  />
                </button>
              )
            })}
          </div>
          <div aria-hidden="true" className="flex gap-2 px-1 sm:gap-4">
            {meses.map((m, i) => (
              <span key={m.periodo} className={cn('flex-1 text-center text-xs leading-tight', i === indice ? 'font-semibold text-texto' : 'text-texto-2')}>
                {corto(m.periodo)}
                {m.periodo === periodoActual() && <span className="block text-[11px] font-normal text-texto-2">en curso</span>}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
