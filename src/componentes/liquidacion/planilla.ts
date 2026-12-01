import type { ViajeDetallado } from '@/datos/consultas'
import type { ColumnaExcel } from '@/lib/excel'
import { ETIQUETAS_MEDIO_PAGO } from '@/lib/etiquetas'
import { formatearPatente } from '@/lib/formato'
import type { ResumenLiquidacion } from '@/lib/liquidacion'
import { horaDeInstante } from '@/lib/tarifas'

/* Planilla del cliente (spec §5): mismas columnas en pantalla (TablaPlanilla) y en el Excel. */

export const COLUMNAS_PLANILLA = [
  { titulo: 'Patente', tipo: 'texto', ancho: 11 },
  { titulo: 'Fecha', tipo: 'fecha', ancho: 12 },
  { titulo: 'Nombre Cliente', tipo: 'texto', ancho: 24 },
  { titulo: 'Fono Cliente', tipo: 'texto', ancho: 17 },
  { titulo: 'Origen', tipo: 'texto', ancho: 30 },
  { titulo: 'Destino', tipo: 'texto', ancho: 30 },
  { titulo: 'Hora Inicio', tipo: 'hora', ancho: 11 },
  { titulo: 'Hora Término', tipo: 'hora', ancho: 12 },
  { titulo: 'Tag/Peaje', tipo: 'clp', ancho: 12 },
  { titulo: 'KM', tipo: 'km', ancho: 20 },
  { titulo: 'Pago Móvil', tipo: 'clp', ancho: 14 },
  { titulo: 'Valor', tipo: 'clp', ancho: 12 },
  { titulo: 'Empresa/Particular', tipo: 'texto', ancho: 26 },
  { titulo: 'Medio de Pago', tipo: 'texto', ancho: 15 },
  { titulo: 'Comentario de Pago', tipo: 'texto', ancho: 36 },
  { titulo: 'Estacionamiento', tipo: 'clp', ancho: 16 },
] as const satisfies readonly ColumnaExcel[]

export interface FilaPlanilla {
  id: string
  patente: string
  /** 'YYYY-MM-DD' */
  fecha: string
  cliente: string
  fono: string
  origen: string
  destino: string
  /** 'HH:mm' o '' */
  horaInicio: string
  horaTermino: string
  peaje: number
  km: number
  pagoMovil: number
  valor: number
  empresa: string
  medioPago: string
  comentario: string
  estacionamiento: number
}

export function filaPlanilla(v: ViajeDetallado): FilaPlanilla {
  return {
    id: v.id,
    patente: v.vehiculo ? formatearPatente(v.vehiculo.patente) : '',
    fecha: v.fecha,
    cliente: v.nombre_pasajero,
    fono: v.telefono_pasajero,
    origen: v.origen,
    destino: v.destino,
    horaInicio: v.inicio_at ? horaDeInstante(v.inicio_at) : (v.hora_programada ?? ''),
    horaTermino: v.fin_at ? horaDeInstante(v.fin_at) : '',
    peaje: v.peaje,
    km: v.km ?? 0,
    pagoMovil: v.pago_movil ?? 0,
    valor: v.valor ?? 0,
    empresa: v.empresa?.nombre ?? '',
    medioPago: ETIQUETAS_MEDIO_PAGO[v.medio_pago],
    comentario: v.comentario,
    estacionamiento: v.estacionamiento,
  }
}

export function totalesPlanilla(filas: readonly FilaPlanilla[]) {
  return filas.reduce(
    (t, f) => ({ pagoMovil: t.pagoMovil + f.pagoMovil, valor: t.valor + f.valor }),
    { pagoMovil: 0, valor: 0 },
  )
}

/** "02/10" */
export function diaMes(fecha: string): string {
  return `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`
}

/** "10 %" o "10,5 %" */
export function textoPorcentaje(pct: number): string {
  return `${String(pct).replace('.', ',')} %`
}

export type TipoLineaLiquidacion = 'total' | 'seccion' | 'descuento' | 'combustible' | 'total_descuentos' | 'pendiente'

export interface LineaLiquidacion {
  clave: string
  etiqueta: string
  monto: number | null
  tipo: TipoLineaLiquidacion
  /** Solo combustible: id de la carga */
  cargaId?: string
}

/** Líneas del bloque con el texto exacto de la planilla. */
export function lineasLiquidacion(r: ResumenLiquidacion): LineaLiquidacion[] {
  return [
    { clave: 'total', etiqueta: 'Total Servicios', monto: r.total_servicios, tipo: 'total' },
    { clave: 'descuentos', etiqueta: 'Descuentos', monto: null, tipo: 'seccion' },
    { clave: 'comision', etiqueta: `${textoPorcentaje(r.comision_empresa_pct)} comisión`, monto: r.comision_empresa, tipo: 'descuento' },
    { clave: 'conductor', etiqueta: 'Pago Conductor', monto: r.pago_conductor, tipo: 'descuento' },
    ...r.cargas.map((c, i) => ({
      clave: `carga-${c.carga_id}-${i}`,
      etiqueta: `Combustible ${diaMes(c.fecha)}`,
      monto: c.monto,
      tipo: 'combustible' as const,
      cargaId: c.carga_id,
    })),
    { clave: 'total-descuentos', etiqueta: 'Total Descuentos', monto: r.total_descuentos, tipo: 'total_descuentos' },
    { clave: 'pendiente', etiqueta: 'Pendiente', monto: r.pendiente, tipo: 'pendiente' },
  ]
}
