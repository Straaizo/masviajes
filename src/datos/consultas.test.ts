import { renderHook, waitFor } from '@testing-library/react'
import { desplazarPeriodo, hoyIso, periodoDe } from '@/lib/periodo'
import {
  useCargas,
  useEmpresasConTarifas,
  useFacturacion,
  useLiquidacion,
  useLiquidaciones,
  usePagos,
  usePasajerosFrecuentes,
  useProximoViaje,
  useResumenMes,
  useVehiculoDelDia,
  useViaje,
  useViajeEnCurso,
  useViajes,
  useViajesHoyConductor,
  useViajesPendientesPago,
  useViajesProximos,
} from './consultas'
import { db } from './db'
import { iniciarViaje } from './repositorio'
import { IDS_DEMO, sembrarSiVacia } from './semilla'

const hoy = hoyIso()
const periodo = periodoDe(hoy)
const anterior = desplazarPeriodo(periodo, -1)

async function esperar<T>(hook: () => T | undefined): Promise<T> {
  const { result } = renderHook(hook)
  await waitFor(() => expect(result.current).not.toBeUndefined(), { timeout: 4000 })
  return result.current as T
}

describe('consultas en vivo', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
  })

  it('viajes de hoy del conductor, próximo viaje y vehículo del día', async () => {
    const deHoy = await esperar(() => useViajesHoyConductor(IDS_DEMO.conductor))
    expect(deHoy.length).toBeGreaterThanOrEqual(5)
    expect(deHoy.every((v) => v.fecha === hoy && v.conductor_id === IDS_DEMO.conductor)).toBe(true)
    expect(deHoy[0]?.empresa?.nombre).toBeTruthy()

    const proximo = await esperar(() => useProximoViaje(IDS_DEMO.conductor))
    expect(proximo?.estado).toBe('programado')
    expect(proximo?.fecha).toBe(hoy)

    const vehiculo = await esperar(() => useVehiculoDelDia(IDS_DEMO.conductor))
    expect(vehiculo?.patente).toBe('KTRL21')
  })

  it('viaje en curso tras iniciar', async () => {
    expect(await esperar(() => useViajeEnCurso(IDS_DEMO.conductor2))).toBeNull()
    const proximo = (await db.viajes.where('[conductor_id+estado]').equals([IDS_DEMO.conductor2, 'programado']).first())!
    await iniciarViaje(proximo.id)
    const enCurso = await esperar(() => useViajeEnCurso(IDS_DEMO.conductor2))
    expect(enCurso?.id).toBe(proximo.id)
  })

  it('filtros de viajes por mes, empresa, estado de pago y búsqueda', async () => {
    const delMes = await esperar(() => useViajes({ periodo: anterior, conductorId: IDS_DEMO.conductor, estado: 'completado' }))
    expect(delMes.length).toBeGreaterThan(70)
    expect(delMes.every((v) => v.fecha.startsWith(anterior))).toBe(true)
    // Más recientes primero por defecto
    expect(delMes[0]!.fecha >= delMes.at(-1)!.fecha).toBe(true)

    const aeropuerto = await esperar(() => useViajes({ busqueda: 'pudahuel', empresaId: IDS_DEMO.empresaParticular }))
    expect(aeropuerto.length).toBeGreaterThan(0)
    expect(aeropuerto.every((v) => v.empresa_id === IDS_DEMO.empresaParticular)).toBe(true)

    const pendientes = await esperar(() => useViajesPendientesPago({ empresaId: IDS_DEMO.empresaCordillera }))
    expect(pendientes.length).toBeGreaterThan(0)
    expect(pendientes.every((v) => v.estado_pago === 'pendiente' && v.estado === 'completado')).toBe(true)

    const proximos = await esperar(() => useViajesProximos({ dias: 2 }))
    expect(proximos.every((v) => v.estado === 'programado' || v.estado === 'en_curso')).toBe(true)
    expect(proximos.length).toBeGreaterThanOrEqual(6)
  })

  it('detalle de viaje con pagos asociados', async () => {
    const pago = (await db.pagos.toArray())[0]!
    const viaje = await esperar(() => useViaje(pago.viaje_ids[0]))
    expect(viaje?.pagos.map((p) => p.id)).toContain(pago.id)
    expect(viaje?.conductor?.nombre).toBeTruthy()
    expect(await esperar(() => useViaje('no-existe'))).toBeNull()
  })

  it('cargas con estado de documentos y pagos detallados', async () => {
    const cargas = await esperar(() => useCargas({ conductorId: IDS_DEMO.conductor, periodo }))
    expect(cargas.some((c) => c.estado_documentos !== 'completa')).toBe(true)
    const pagos = await esperar(() => usePagos({ empresaId: IDS_DEMO.empresaMaipo }))
    expect(pagos.length).toBeGreaterThan(0)
    expect(pagos.every((p) => p.diferencia === 0 && p.viajes.length === p.viaje_ids.length)).toBe(true)
  })

  it('liquidación cerrada (mes anterior) y en vivo (mes actual)', async () => {
    const cerrada = await esperar(() => useLiquidacion(IDS_DEMO.conductor, anterior))
    expect(cerrada?.estado).toBe('cerrada')
    expect(cerrada?.viajes.length).toBe(cerrada?.resumen.cantidad_viajes)
    const enVivo = await esperar(() => useLiquidacion(IDS_DEMO.conductor, periodo))
    expect(enVivo?.estado).toBe('borrador')
    expect(enVivo?.registro).toBeNull()
    expect(enVivo?.resumen.pendiente).toBe(enVivo!.resumen.total_servicios - enVivo!.resumen.total_descuentos)
    const todas = await esperar(() => useLiquidaciones(periodo))
    expect(todas.map((l) => l.conductor_id).sort()).toEqual([IDS_DEMO.conductor, IDS_DEMO.conductor2].sort())
  })

  it('resumen del mes, facturación, empresas con tarifas y pasajeros frecuentes', async () => {
    const resumen = await esperar(() => useResumenMes(anterior))
    expect(resumen.total_servicios).toBe(resumen.cobrado + resumen.por_cobrar)
    expect(resumen.saldo).toBe(resumen.total_servicios - resumen.comision_empresa - resumen.pago_conductores - resumen.combustible)
    expect(resumen.por_dia.length).toBeGreaterThanOrEqual(28)
    expect(resumen.por_empresa.reduce((s, e) => s + e.total, 0)).toBe(resumen.total_servicios)

    const facturacion = await esperar(() => useFacturacion(anterior))
    expect(facturacion.reduce((s, f) => s + f.total, 0)).toBe(resumen.total_servicios)
    expect(facturacion.find((f) => f.empresa.id === IDS_DEMO.empresaCordillera)?.pendiente).toBeGreaterThan(0)

    const empresas = await esperar(() => useEmpresasConTarifas(true))
    expect(empresas.at(-1)?.nombre).toBe('PARTICULAR')
    expect(empresas.find((e) => e.id === IDS_DEMO.empresaMaipo)?.tarifas).toHaveLength(2)

    const frecuentes = await esperar(() => usePasajerosFrecuentes())
    expect(frecuentes[0]!.veces).toBeGreaterThan(1)
  })
})
