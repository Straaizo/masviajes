import type { Viaje } from '@/tipos/modelo'
import { estadoDocumentosCarga, puedeIniciarViaje, resumirViajes, segundosViaje, siguienteCodigo } from './negocio'
import { compararCronologico, estadoPagoViaje, montoCubiertoViaje, repartirPago, sugerirViajesParaPago } from './pagos'
import {
  desplazarFechaIso,
  desplazarPeriodo,
  formarPeriodo,
  limitesPeriodo,
  nombrePeriodo,
  parsearPeriodo,
  periodoDe,
} from './periodo'

describe('negocio', () => {
  it('código correlativo VJ-####', () => {
    expect(siguienteCodigo([])).toBe('VJ-0001')
    expect(siguienteCodigo(['VJ-1001', 'VJ-0999', 'VJ-1203'])).toBe('VJ-1204')
  })

  it('solo un viaje en curso por conductor', () => {
    expect(puedeIniciarViaje([{ estado: 'programado' }, { estado: 'completado' }])).toBe(true)
    expect(puedeIniciarViaje([{ estado: 'en_curso' }])).toBe(false)
  })

  it('cronómetro desde inicio_at hasta fin_at o ahora', () => {
    const inicio_at = '2026-11-27T10:00:00.000Z'
    expect(segundosViaje({ inicio_at, fin_at: null }, new Date('2026-11-27T10:12:30.000Z'))).toBe(750)
    expect(segundosViaje({ inicio_at, fin_at: '2026-11-27T10:45:00.000Z' }, new Date('2026-11-27T12:00:00.000Z'))).toBe(2700)
    expect(segundosViaje({ inicio_at: null, fin_at: null })).toBe(0)
  })

  it('estado de documentos de la carga', () => {
    const comprobante = { foto_local: null, monto: 1, fecha: '2026-11-01', numero_operacion: '1' }
    const boleta = { foto_local: null, rut_emisor: '', neto: 1, iva: 0, total: 1, litros: 1, tipo: 'diesel' as const, patente: '', fecha: '2026-11-01' }
    expect(estadoDocumentosCarga({ comprobante, boleta })).toBe('completa')
    expect(estadoDocumentosCarga({ comprobante, boleta: null })).toBe('falta_boleta')
    expect(estadoDocumentosCarga({ comprobante: null, boleta })).toBe('falta_comprobante')
    expect(estadoDocumentosCarga({ comprobante: null, boleta: null })).toBe('sin_documentos')
  })

  it('resumen de viajes (día del conductor)', () => {
    const r = resumirViajes([
      { estado: 'completado', km: 10.25, pago_movil: 20000, valor: 4000, estado_pago: 'pagado' },
      { estado: 'completado', km: 5, pago_movil: 10000, valor: 2000, estado_pago: 'pendiente' },
      { estado: 'programado', km: null, pago_movil: null, valor: null, estado_pago: 'pendiente' },
      { estado: 'cancelado', km: null, pago_movil: null, valor: null, estado_pago: 'pendiente' },
    ])
    expect(r).toEqual({ viajes: 3, completados: 2, km: 15.3, cobrado: 30000, comision: 6000, pagado: 20000, pendiente_pago: 10000 })
  })
})

describe('pagos', () => {
  const v = (id: string, fecha: string, pago_movil: number, hora = '10:00') =>
    ({ id, fecha, hora_programada: hora, inicio_at: null, pago_movil }) as Pick<
      Viaje,
      'id' | 'fecha' | 'hora_programada' | 'inicio_at' | 'pago_movil'
    >

  it('auto-asigna del más antiguo al más reciente hasta cubrir el monto', () => {
    const pendientes = [v('c', '2026-11-03', 15000), v('a', '2026-11-01', 20000), v('b', '2026-11-02', 10000)]
    expect(sugerirViajesParaPago(30000, pendientes)).toEqual({ viaje_ids: ['a', 'b'], total_asignado: 30000, diferencia: 0 })
  })

  it('salta los viajes que no caben y deja la diferencia', () => {
    const pendientes = [v('a', '2026-11-01', 20000), v('b', '2026-11-02', 30000), v('c', '2026-11-03', 5000)]
    expect(sugerirViajesParaPago(26000, pendientes)).toEqual({ viaje_ids: ['a', 'c'], total_asignado: 25000, diferencia: 1000 })
  })

  it('orden cronológico por fecha y hora', () => {
    const lista = [v('b', '2026-11-01', 0, '14:00'), v('a', '2026-11-01', 0, '08:00'), v('c', '2026-10-31', 0, '23:00')]
    expect(lista.sort(compararCronologico).map((x) => x.id)).toEqual(['c', 'a', 'b'])
  })

  it('estado de pago: pagado si el pago cubre todo el Pago Móvil o si fue en efectivo', () => {
    expect(estadoPagoViaje({ estado: 'completado', medio_pago: 'transferencia', pago_movil: 20000 }, 20000)).toBe('pagado')
    expect(estadoPagoViaje({ estado: 'completado', medio_pago: 'transferencia', pago_movil: 20000 }, 5000)).toBe('pendiente')
    expect(estadoPagoViaje({ estado: 'completado', medio_pago: 'efectivo', pago_movil: 20000 }, 0)).toBe('pagado')
    expect(estadoPagoViaje({ estado: 'completado', medio_pago: 'transferencia', pago_movil: 20000 }, 0)).toBe('pendiente')
    expect(estadoPagoViaje({ estado: 'programado', medio_pago: 'efectivo', pago_movil: null }, 0)).toBe('pendiente')
  })

  it('reparte un pago parcial en orden cronológico', () => {
    const viajes = [v('b', '2026-11-02', 10000), v('a', '2026-11-01', 20000)]
    const reparto = repartirPago(25000, viajes)
    expect(reparto.get('a')).toBe(20000)
    expect(reparto.get('b')).toBe(5000)
    const porId = new Map(viajes.map((x) => [x.id, x]))
    const pagos = [
      { monto: 25000, viaje_ids: ['a', 'b'] },
      { monto: 5000, viaje_ids: ['b'] },
    ]
    expect(montoCubiertoViaje('b', pagos, porId)).toBe(10000)
    expect(montoCubiertoViaje('a', pagos.slice(1), porId)).toBe(0)
  })
})

describe('periodos aaaa-mm', () => {
  it('forma, parsea y desplaza', () => {
    expect(formarPeriodo(2026, 3)).toBe('2026-03')
    expect(parsearPeriodo('2026-10')).toEqual({ anio: 2026, mes: 10 })
    expect(parsearPeriodo('2026-13')).toBeNull()
    expect(desplazarPeriodo('2026-01', -1)).toBe('2025-12')
    expect(desplazarPeriodo('2026-11', 2)).toBe('2027-01')
    expect(periodoDe('2026-10-31')).toBe('2026-10')
  })

  it('límites y nombre del mes', () => {
    expect(limitesPeriodo('2026-02')).toEqual({ desde: '2026-02-01', hasta: '2026-02-28' })
    expect(limitesPeriodo('2026-10')).toEqual({ desde: '2026-10-01', hasta: '2026-10-31' })
    expect(nombrePeriodo('2026-10')).toBe('Octubre 2026')
    expect(desplazarFechaIso('2026-10-31', 1)).toBe('2026-11-01')
  })
})
