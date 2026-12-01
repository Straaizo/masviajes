import { clasesEnlaceAccion } from '@/componentes/ui'
import { Lock, PencilLine } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { formatearCLP } from '@/lib/formato'
import type { ResumenLiquidacion } from '@/lib/liquidacion'
import { nombrePeriodo } from '@/lib/periodo'
import { lineasLiquidacion } from './planilla'

export interface BloqueLiquidacionProps {
  resumen: ResumenLiquidacion
  conductor: string
  /** 'aaaa-mm' */
  periodo: string
  estado: 'borrador' | 'cerrada'
  /** "01-11-2026" */
  cerradaEl?: string
  /** Enlace de cada línea de combustible (ver la carga) */
  enlaceCarga?: (cargaId: string) => string
  className?: string
}

const CARGAS_VISIBLES_MOVIL = 3
const LIMITE_PLEGADO = 6

/** Réplica del bloque de liquidación de la planilla del cliente (tabla real con caption). */
/** Nombres en pantalla con el glosario de la app (el Excel conserva los textos exactos de la planilla). */
const ETIQUETAS_PANTALLA: Record<string, (r: { comision_empresa_pct: number }) => string> = {
  total: () => 'Total servicios',
  descuentos: () => 'Se descuenta',
  comision: (r) => `Comisión empresa (${String(r.comision_empresa_pct).replace('.', ',')} %)`,
  conductor: () => 'Pago al conductor',
  'total-descuentos': () => 'Total descontado',
  pendiente: () => 'Saldo del mes',
}

/** Explicación corta bajo cada línea (en pantalla; el Excel conserva los textos de la planilla). */
const AYUDAS: Record<string, string> = {
  total: 'Suma de lo cobrado en los viajes del mes',
  comision: 'Lo que queda para la empresa',
  conductor: 'Lo que gana el conductor por sus viajes',
}

export function BloqueLiquidacion({ resumen, conductor, periodo, estado, cerradaEl, enlaceCarga, className }: BloqueLiquidacionProps) {
  const [expandido, setExpandido] = useState(false)
  // Posición de cada carga entre las líneas de combustible (para plegarlas en móvil)
  const lineas = lineasLiquidacion(resumen).reduce<{ lista: (ReturnType<typeof lineasLiquidacion>[number] & { posicion: number })[]; cargas: number }>(
    (acc, l) => {
      const esCarga = l.tipo === 'combustible'
      acc.lista.push({ ...l, etiqueta: ETIQUETAS_PANTALLA[l.clave]?.(resumen) ?? l.etiqueta, posicion: esCarga ? acc.cargas : -1 })
      return { lista: acc.lista, cargas: esCarga ? acc.cargas + 1 : acc.cargas }
    },
    { lista: [], cargas: 0 },
  ).lista
  const mes = nombrePeriodo(periodo).toLowerCase()
  const cantidadCargas = resumen.cargas.length
  const plegable = cantidadCargas > LIMITE_PLEGADO && !expandido
  const ocultas = cantidadCargas - CARGAS_VISIBLES_MOVIL
  const negativo = resumen.pendiente < 0

  return (
    <div className={cn('overflow-hidden rounded-tarjeta bg-superficie shadow-tarjeta', className)}>
      <table className="w-full border-collapse text-sm">
        <caption className="border-b border-borde bg-primario-suave px-4 py-3 text-left">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-etiqueta">
            {estado === 'cerrada' ? (
              <Lock aria-hidden="true" size={16} strokeWidth={2} className="text-exito" />
            ) : (
              <PencilLine aria-hidden="true" size={16} strokeWidth={2} className="text-texto-2" />
            )}
            <span>
              Liquidación {mes} · {conductor}
            </span>
          </span>
          <span className="mt-0.5 block text-xs font-normal text-texto-2">
            {estado === 'cerrada' ? `Cerrada${cerradaEl ? ` el ${cerradaEl}` : ''} · ya no cambia` : 'Abierta · aún cambia con cada viaje'}
          </span>
        </caption>
        <tbody>
          {lineas.map((l) => {
            const esCarga = l.tipo === 'combustible'
            const posicion = l.posicion
            const ocultaEnMovil = esCarga && plegable && posicion >= CARGAS_VISIBLES_MOVIL
            const sangria = l.tipo === 'descuento' || esCarga
            if (l.tipo === 'pendiente') {
              return (
                <tr key={l.clave} className={cn(negativo ? 'bg-peligro-suave text-peligro' : 'sobre-oscuro bg-tinta text-white')}>
                  <th scope="row" className="h-14 px-4 text-left text-base font-semibold">
                    {l.etiqueta}
                    {negativo ? (
                      <span className="block text-xs font-normal">Los descuentos superan los servicios del mes.</span>
                    ) : (
                      <span className="block text-xs font-normal text-sobre-oscuro">Lo que queda del mes después de pagar comisión, conductor y combustible</span>
                    )}
                  </th>
                  <td className="cifras px-4 text-right text-2xl font-bold">
                    {negativo ? `−${formatearCLP(Math.abs(l.monto ?? 0))}` : formatearCLP(l.monto ?? 0)}
                  </td>
                </tr>
              )
            }
            const destacada = l.tipo === 'total' || l.tipo === 'total_descuentos'
            const etiqueta =
              esCarga && enlaceCarga && l.cargaId ? (
                <Link to={enlaceCarga(l.cargaId)} className="inline-flex min-h-tactil items-center gap-2 hover:underline lg:min-h-0">
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-combustible" />
                  {l.etiqueta}
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2">
                  {esCarga && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-combustible" />}
                  {l.etiqueta}
                </span>
              )
            const fila = (
              <tr
                key={l.clave}
                className={cn(
                  'border-b border-borde',
                  l.tipo === 'total_descuentos' && 'border-t-2 border-t-borde-input',
                  ocultaEnMovil && 'max-lg:hidden',
                )}
              >
                <th
                  scope="row"
                  colSpan={l.monto === null ? 2 : 1}
                  className={cn(
                    'h-12 px-4 text-left lg:h-10',
                    sangria && 'pl-8',
                    destacada ? 'text-base font-semibold text-texto' : l.tipo === 'seccion' ? 'font-medium text-texto-2' : 'font-normal text-texto',
                  )}
                >
                  {etiqueta}
                  {AYUDAS[l.clave] && <span className="block text-xs font-normal text-texto-2">{AYUDAS[l.clave]}</span>}
                </th>
                {l.monto !== null && (
                  <td className={cn('cifras px-4 text-right', destacada ? 'text-base font-semibold' : 'text-texto')}>
                    {formatearCLP(l.monto)}
                  </td>
                )}
              </tr>
            )
            if (!(plegable && posicion === CARGAS_VISIBLES_MOVIL - 1)) return fila
            return [
              fila,
              <tr key="ver-mas" className="border-b border-borde lg:hidden">
                <td colSpan={2} className="px-4 pl-8">
                  <button
                    type="button"
                    onClick={() => setExpandido(true)}
                    className={clasesEnlaceAccion}
                  >
                    Ver {ocultas} cargas más
                  </button>
                </td>
              </tr>,
            ]
          })}
        </tbody>
      </table>
    </div>
  )
}
