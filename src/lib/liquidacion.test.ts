import type { CargaCombustible, Viaje } from '@/tipos/modelo'
import {
  calcularComisionEmpresa,
  calcularLiquidacion,
  idLiquidacion,
  liquidacionDelPeriodo,
  registroLiquidacion,
  resumenDeRegistro,
} from './liquidacion'

type ViajeLiq = Pick<Viaje, 'id' | 'estado' | 'pago_movil' | 'valor'>
type CargaLiq = Pick<CargaCombustible, 'id' | 'fecha' | 'monto'>

/** Reparte un total en n partes enteras que suman exactamente el total. */
function repartir(total: number, n: number): number[] {
  const base = Math.floor(total / n)
  return Array.from({ length: n }, (_, i) => base + (i < total - base * n ? 1 : 0))
}

describe('liquidación mensual', () => {
  it('test de aceptación: caso de referencia de octubre (solo montos) → pendiente 1.273.652', () => {
    const pagos = repartir(2_982_617, 87)
    const valores = repartir(620_703, 87)
    const viajes: ViajeLiq[] = pagos.map((p, i) => ({ id: `v${i}`, estado: 'completado', pago_movil: p, valor: valores[i]! }))
    const montos = [100_000, 100_000, 80_000, 80_000, 60_000, 60_000, 60_000, 60_000, 60_000, 70_000, 60_000]
    const cargas: CargaLiq[] = montos.map((monto, i) => ({ id: `c${i}`, fecha: `2026-10-${String(i * 2 + 1).padStart(2, '0')}`, monto }))

    const r = calcularLiquidacion(viajes, cargas, 10)

    expect(r.total_servicios).toBe(2_982_617)
    expect(r.comision_empresa).toBe(298_262)
    expect(r.pago_conductor).toBe(620_703)
    expect(r.combustible_total).toBe(790_000)
    expect(r.cargas).toHaveLength(11)
    expect(r.total_descuentos).toBe(1_708_965)
    expect(r.pendiente).toBe(1_273_652)
  })

  it('ignora viajes no completados', () => {
    const viajes: ViajeLiq[] = [
      { id: 'a', estado: 'completado', pago_movil: 10000, valor: 2000 },
      { id: 'b', estado: 'programado', pago_movil: null, valor: null },
      { id: 'c', estado: 'cancelado', pago_movil: 9999, valor: 999 },
      { id: 'd', estado: 'en_curso', pago_movil: null, valor: null },
    ]
    const r = calcularLiquidacion(viajes, [], 10)
    expect(r).toMatchObject({ total_servicios: 10000, pago_conductor: 2000, comision_empresa: 1000, pendiente: 7000, cantidad_viajes: 1 })
    expect(r.viaje_ids).toEqual(['a'])
  })

  it('la comisión de la empresa se redondea', () => {
    expect(calcularComisionEmpresa(2_982_617, 10)).toBe(298_262)
    expect(calcularComisionEmpresa(15, 10)).toBe(2)
    expect(calcularComisionEmpresa(14, 10)).toBe(1)
  })

  it('el pendiente puede quedar negativo si los descuentos superan los servicios', () => {
    const r = calcularLiquidacion([], [{ id: 'c', fecha: '2026-10-01', monto: 50_000 }], 10)
    expect(r.pendiente).toBe(-50_000)
  })

  it('ordena las cargas por fecha', () => {
    const r = calcularLiquidacion(
      [],
      [
        { id: 'b', fecha: '2026-10-20', monto: 1 },
        { id: 'a', fecha: '2026-10-02', monto: 2 },
      ],
      10,
    )
    expect(r.cargas.map((c) => c.carga_id)).toEqual(['a', 'b'])
  })

  it('filtra por conductor y mes', () => {
    const viaje = (id: string, conductor_id: string, fecha: string): Viaje =>
      ({ id, conductor_id, fecha, estado: 'completado', pago_movil: 1000, valor: 200 }) as Viaje
    const carga = (id: string, conductor_id: string, fecha: string): CargaCombustible =>
      ({ id, conductor_id, fecha, monto: 100 }) as CargaCombustible
    const r = liquidacionDelPeriodo(
      'c1',
      '2026-10',
      [viaje('1', 'c1', '2026-10-31'), viaje('2', 'c1', '2026-11-01'), viaje('3', 'c2', '2026-10-15')],
      [carga('a', 'c1', '2026-10-01'), carga('b', 'c2', '2026-10-01'), carga('c', 'c1', '2026-09-30')],
      10,
    )
    expect(r.viaje_ids).toEqual(['1'])
    expect(r.cargas.map((c) => c.carga_id)).toEqual(['a'])
  })

  it('registro cerrado conserva los valores y se puede volver a leer', () => {
    const r = calcularLiquidacion([{ id: 'a', estado: 'completado', pago_movil: 10000, valor: 2000 }], [], 10)
    const reg = registroLiquidacion('c1', '2026-10', r, 'cerrada', '2026-11-02T22:00:00.000Z')
    expect(reg.id).toBe(idLiquidacion('c1', 2026, 10))
    expect(reg).toMatchObject({ anio: 2026, mes: 10, estado: 'cerrada', cerrada_at: '2026-11-02T22:00:00.000Z' })
    expect(resumenDeRegistro(reg)).toEqual(r)
    expect(() => registroLiquidacion('c1', '2026-13', r, 'borrador', '')).toThrow()
  })
})
