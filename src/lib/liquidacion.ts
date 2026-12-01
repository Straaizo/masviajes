import type { CargaCombustible, CargaLiquidada, Liquidacion, Viaje } from '@/tipos/modelo'
import { formarPeriodo, parsearPeriodo } from './periodo'

/* Liquidación mensual por conductor (spec sección 3, punto 8). Motor puro. */

export interface ResumenLiquidacion {
  total_servicios: number
  comision_empresa: number
  pago_conductor: number
  combustible_total: number
  total_descuentos: number
  pendiente: number
  comision_empresa_pct: number
  cantidad_viajes: number
  viaje_ids: string[]
  /** Cargas ordenadas por fecha (en el Excel: "Combustible dd/mm") */
  cargas: CargaLiquidada[]
}

/** Comisión empresa = round(total × %). */
export function calcularComisionEmpresa(totalServicios: number, pct: number): number {
  return Math.round((totalServicios * pct) / 100)
}

/**
 * Total Servicios = Σ Pago Móvil de los viajes completados; Comisión = round(Total × %);
 * Pago Conductor = Σ Valor; Combustible = Σ monto de cargas;
 * Total Descuentos = comisión + pago conductor + combustible; Pendiente = Total − Descuentos.
 * Los viajes no completados se ignoran. No filtra por mes ni conductor: eso lo hace quien llama.
 */
export function calcularLiquidacion(
  viajes: readonly Pick<Viaje, 'id' | 'estado' | 'pago_movil' | 'valor'>[],
  cargas: readonly Pick<CargaCombustible, 'id' | 'fecha' | 'monto'>[],
  comisionEmpresaPct: number,
): ResumenLiquidacion {
  const completados = viajes.filter((v) => v.estado === 'completado')
  const total_servicios = completados.reduce((s, v) => s + (v.pago_movil ?? 0), 0)
  const pago_conductor = completados.reduce((s, v) => s + (v.valor ?? 0), 0)
  const combustible_total = cargas.reduce((s, c) => s + c.monto, 0)
  const comision_empresa = calcularComisionEmpresa(total_servicios, comisionEmpresaPct)
  const total_descuentos = comision_empresa + pago_conductor + combustible_total
  return {
    total_servicios,
    comision_empresa,
    pago_conductor,
    combustible_total,
    total_descuentos,
    pendiente: total_servicios - total_descuentos,
    comision_empresa_pct: comisionEmpresaPct,
    cantidad_viajes: completados.length,
    viaje_ids: completados.map((v) => v.id),
    cargas: [...cargas]
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((c) => ({ carga_id: c.id, fecha: c.fecha, monto: c.monto })),
  }
}

/** Filtra viajes y cargas del conductor en el mes 'aaaa-mm' y calcula la liquidación. */
export function liquidacionDelPeriodo(
  conductorId: string,
  periodo: string,
  viajes: readonly Viaje[],
  cargas: readonly CargaCombustible[],
  comisionEmpresaPct: number,
): ResumenLiquidacion {
  const delMes = (fecha: string) => fecha.startsWith(`${periodo}-`)
  return calcularLiquidacion(
    viajes.filter((v) => v.conductor_id === conductorId && delMes(v.fecha)),
    cargas.filter((c) => c.conductor_id === conductorId && delMes(c.fecha)),
    comisionEmpresaPct,
  )
}

/** Id del registro de liquidación: `${conductorId}_${aaaa-mm}`. */
export function idLiquidacion(conductorId: string, anio: number, mes: number): string {
  return `${conductorId}_${formarPeriodo(anio, mes)}`
}

/** Registro listo para guardar a partir del resumen. */
export function registroLiquidacion(
  conductorId: string,
  periodo: string,
  resumen: ResumenLiquidacion,
  estado: Liquidacion['estado'],
  ahoraIso: string,
): Liquidacion {
  const p = parsearPeriodo(periodo)
  if (!p) throw new Error(`Periodo inválido: ${periodo}`)
  return {
    id: idLiquidacion(conductorId, p.anio, p.mes),
    conductor_id: conductorId,
    anio: p.anio,
    mes: p.mes,
    total_servicios: resumen.total_servicios,
    comision_empresa: resumen.comision_empresa,
    pago_conductor: resumen.pago_conductor,
    combustible_total: resumen.combustible_total,
    total_descuentos: resumen.total_descuentos,
    pendiente: resumen.pendiente,
    comision_empresa_pct: resumen.comision_empresa_pct,
    viaje_ids: resumen.viaje_ids,
    cargas: resumen.cargas,
    estado,
    cerrada_at: estado === 'cerrada' ? ahoraIso : null,
    actualizado_at: ahoraIso,
  }
}

/** Resumen guardado en una liquidación cerrada (valores congelados). */
export function resumenDeRegistro(l: Liquidacion): ResumenLiquidacion {
  return {
    total_servicios: l.total_servicios,
    comision_empresa: l.comision_empresa,
    pago_conductor: l.pago_conductor,
    combustible_total: l.combustible_total,
    total_descuentos: l.total_descuentos,
    pendiente: l.pendiente,
    comision_empresa_pct: l.comision_empresa_pct,
    cantidad_viajes: l.viaje_ids.length,
    viaje_ids: l.viaje_ids,
    cargas: l.cargas,
  }
}
