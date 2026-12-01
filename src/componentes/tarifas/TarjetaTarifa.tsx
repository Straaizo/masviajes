import { Calculator, Pencil, Power, PowerOff } from 'lucide-react'
import { Boton, Insignia, Tarjeta } from '@/componentes/ui'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import { formatearNumeroCampo } from '@/lib/numero'
import type { Tarifa } from '@/tipos/modelo'

export interface TarjetaTarifaProps {
  tarifa: Tarifa
  /** % por defecto de Configuración (comisión null) */
  pctDefecto: number
  alEditar: () => void
  alCambiarEstado: () => void
  /** Solo móvil: abre el simulador en una hoja inferior */
  alSimular: () => void
}

const fechaCortaAnio = (iso: string) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`

/** Resumen de una tarifa con sus valores, comisión y vigencia (spec UX C8). */
export function TarjetaTarifa({ tarifa, pctDefecto, alEditar, alCambiarEstado, alSimular }: TarjetaTarifaProps) {
  const comision =
    tarifa.comision_conductor_tipo === 'monto'
      ? `${formatearCLP(tarifa.comision_conductor_valor ?? 0)} por viaje`
      : `${formatearNumeroCampo(tarifa.comision_conductor_valor ?? pctDefecto, 1)} %${tarifa.comision_conductor_valor === null ? ' (por defecto)' : ''}`
  const vigencia = `desde ${fechaCortaAnio(tarifa.vigente_desde)}${tarifa.vigente_hasta ? ` hasta ${fechaCortaAnio(tarifa.vigente_hasta)}` : ''}`

  return (
    <Tarjeta className={cn('flex flex-col gap-3 p-4 sm:p-5', !tarifa.activa && 'bg-fondo')}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-base font-bold">{tarifa.nombre}</h3>
        <Insignia tono="neutro">{tarifa.modelo === 'variable' ? 'Variable' : 'Fija por pasajero'}</Insignia>
        {tarifa.modelo === 'variable' && (tarifa.pasajeros_min !== null || tarifa.pasajeros_max !== null) && (
          <Insignia tono="neutro">
            {tarifa.pasajeros_min ?? 1} a {tarifa.pasajeros_max ?? 'más'} pasajeros
          </Insignia>
        )}
        <Insignia tono={tarifa.activa ? 'exito' : 'neutro'} className={cn(!tarifa.activa && 'bg-superficie ring-1 ring-borde-input')}>{tarifa.activa ? 'Activa' : 'Inactiva'}</Insignia>
      </div>

      {tarifa.modelo === 'variable' ? (
        <dl className="grid grid-cols-3 gap-2">
          {(
            [
              ['Tarifa base', tarifa.bajada],
              ['Por km', tarifa.costo_km],
              ['Por minuto', tarifa.costo_minuto],
            ] as const
          ).map(([etiqueta, valor]) => (
            <div key={etiqueta} className="rounded-input bg-fondo px-3 py-2">
              <dt className="text-xs text-texto-2">{etiqueta}</dt>
              <dd className="cifras text-base font-semibold text-tinta">{formatearCLP(valor)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-texto">
            <span className="cifras font-semibold text-primario">{tarifa.minutos_incluidos} min</span> incluidos · minuto extra{' '}
            <span className="cifras font-semibold">{formatearCLP(tarifa.costo_minuto_extra)}</span>
          </p>
          <ul aria-label={`Pasajeros de ${tarifa.nombre}`} className="divide-y divide-borde rounded-input border border-borde">
            {tarifa.pasajeros.map((p) => (
              <li key={p.nombre_pasajero} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 truncate">{p.nombre_pasajero}</span>
                <span className="cifras font-semibold">{formatearCLP(p.monto)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-sm text-texto-2">
        Pago al conductor: {comision} del viaje · {vigencia}
      </p>

      <div className="flex flex-wrap gap-2 border-t border-borde pt-3">
        <Boton variante="secundario" tamano="compacto" icono={<Pencil aria-hidden="true" size={16} strokeWidth={2} />} onClick={alEditar}>
          Editar
        </Boton>
        <Boton
          variante="secundario"
          tamano="compacto"
          icono={
            tarifa.activa ? <PowerOff aria-hidden="true" size={16} strokeWidth={2} /> : <Power aria-hidden="true" size={16} strokeWidth={2} />
          }
          onClick={alCambiarEstado}
          className={cn(tarifa.activa && 'text-peligro hover:bg-peligro-suave')}
          aria-label={`${tarifa.activa ? 'Desactivar' : 'Activar'} ${tarifa.nombre}`}
        >
          {tarifa.activa ? 'Desactivar' : 'Activar'}
        </Boton>
        <Boton
          variante="fantasma"
          tamano="compacto"
          icono={<Calculator aria-hidden="true" size={16} strokeWidth={2} />}
          onClick={alSimular}
          className="lg:hidden"
        >
          Simular
        </Boton>
      </div>
    </Tarjeta>
  )
}
