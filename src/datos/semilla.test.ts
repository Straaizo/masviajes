import { liquidacionDelPeriodo } from '@/lib/liquidacion'
import { validarRut } from '@/lib/rut'
import { generarDatosDemo, IDS_DEMO } from './semilla'

const HOY = new Date(2026, 10, 27, 10, 30)

describe('semilla de demostración', () => {
  const datos = generarDatosDemo(HOY)
  const delConductor = (periodo: string, id: string = IDS_DEMO.conductor) =>
    liquidacionDelPeriodo(id, periodo, datos.viajes, datos.cargas, 10)

  it('es determinista para una misma fecha', () => {
    expect(generarDatosDemo(HOY)).toEqual(datos)
  })

  it('tiene 4 cuentas (admin, despachador y 2 conductores) con RUT válido', () => {
    expect(datos.usuarios.map((u) => [u.correo, u.rol])).toEqual([
      ['admin@demo.cl', 'admin'],
      ['despacho@demo.cl', 'despachador'],
      ['conductor@demo.cl', 'conductor'],
      ['conductor2@demo.cl', 'conductor'],
    ])
    for (const u of datos.usuarios) expect(validarRut(u.rut)).toBe(true)
  })

  it('usa 3 vehículos y 5 empresas ficticias con la estructura del cliente', () => {
    expect(datos.vehiculos.map((v) => v.patente)).toEqual(['KTRL21', 'PHXD58', 'JWBT73'])
    expect(datos.empresas.map((e) => e.nombre)).toEqual([
      'Agroindustrial del Maipo',
      'Constructora Cordillera',
      'Colegio Los Aromos',
      'Agroindustrial Planta Norte',
      'PARTICULAR',
    ])
    const porEmpresa = (id: string) => datos.tarifas.filter((t) => t.empresa_id === id)
    expect(porEmpresa(IDS_DEMO.empresaMaipo).map((t) => t.nombre)).toEqual(['Oficina central', 'Planta San Bernardo'])
    expect(porEmpresa(IDS_DEMO.empresaAromos).map((t) => t.modelo === 'variable' && [t.pasajeros_min, t.pasajeros_max])).toEqual([
      [1, 4],
      [5, 7],
    ])
    const fija = porEmpresa(IDS_DEMO.empresaNorte)[0]
    expect(fija?.modelo === 'fija_pasajero' && [fija.pasajeros.length, fija.minutos_incluidos, fija.costo_minuto_extra]).toEqual([5, 45, 230])
    expect(porEmpresa(IDS_DEMO.empresaParticular)).toHaveLength(0)
    for (const t of datos.tarifas) {
      if (t.modelo !== 'variable') continue
      expect(t.bajada).toBeGreaterThanOrEqual(1500)
      expect(t.costo_km).toBeGreaterThanOrEqual(650)
      expect(t.costo_km).toBeLessThanOrEqual(900)
      expect(t.costo_minuto).toBeGreaterThanOrEqual(100)
      expect(t.costo_minuto).toBeLessThanOrEqual(260)
    }
  })

  it('el mes anterior completo del conductor principal tiene volumen realista', () => {
    const r = delConductor('2026-10')
    expect(r.cantidad_viajes).toBeGreaterThanOrEqual(80)
    expect(r.cantidad_viajes).toBeLessThanOrEqual(95)
    expect(r.cargas.length).toBeGreaterThanOrEqual(10)
    expect(r.cargas.length).toBeLessThanOrEqual(11)
    expect(r.total_servicios).toBeGreaterThan(2_500_000)
    expect(r.total_servicios).toBeLessThan(3_500_000)
    expect(r.combustible_total).toBeGreaterThan(700_000)
    expect(r.combustible_total).toBeLessThan(900_000)
  })

  it('el mes actual llega hasta hoy, con agenda programada hasta fin de mes (mínimo 2 semanas)', () => {
    expect(datos.viajes.every((v) => v.fecha >= '2026-10-01' && v.fecha <= '2026-12-11')).toBe(true)
    // Después de mañana solo hay agenda programada, todos los días hasta el fin de la ventana salvo domingos sin viajes
    const futuros = datos.viajes.filter((v) => v.fecha > '2026-11-28')
    expect(futuros.length).toBeGreaterThan(20)
    expect(futuros.every((v) => v.estado === 'programado')).toBe(true)
    expect(futuros.some((v) => v.fecha === '2026-11-30')).toBe(true)
    const programados = (fecha: string) => datos.viajes.filter((v) => v.fecha === fecha && v.estado === 'programado')
    expect(programados('2026-11-27').filter((v) => v.conductor_id === IDS_DEMO.conductor).length).toBeGreaterThanOrEqual(2)
    expect(programados('2026-11-28').length).toBeGreaterThanOrEqual(4)
    expect(datos.viajes.filter((v) => v.fecha < '2026-11-27').every((v) => v.estado === 'completado')).toBe(true)
    expect(datos.viajes.some((v) => v.estado === 'en_curso')).toBe(false)
  })

  it('incluye madrugadas, cruces de medianoche, aeropuerto y cobros manuales', () => {
    const completados = datos.viajes.filter((v) => v.estado === 'completado')
    const local = (iso: string | null) => new Date(iso ?? '')
    expect(completados.some((v) => local(v.inicio_at).getHours() < 6)).toBe(true)
    expect(completados.some((v) => local(v.fin_at).getDate() !== local(v.inicio_at).getDate())).toBe(true)
    expect(completados.filter((v) => /Aeropuerto/.test(v.origen + v.destino)).length).toBeGreaterThan(20)
    expect(completados.some((v) => v.monto_manual)).toBe(true)
    expect(completados.every((v) => v.pago_movil !== null && v.valor !== null && v.km !== null)).toBe(true)
  })

  it('mezcla pagados y pendientes, con pagos recibidos que cuadran con sus viajes', () => {
    const completados = datos.viajes.filter((v) => v.estado === 'completado')
    expect(completados.some((v) => v.estado_pago === 'pagado')).toBe(true)
    expect(completados.some((v) => v.estado_pago === 'pendiente')).toBe(true)
    expect(datos.pagos.length).toBeGreaterThan(4)
    const porId = new Map(datos.viajes.map((v) => [v.id, v]))
    for (const p of datos.pagos) {
      const total = p.viaje_ids.reduce((s, id) => s + (porId.get(id)?.pago_movil ?? 0), 0)
      expect(total).toBe(p.monto)
      for (const id of p.viaje_ids) expect(porId.get(id)?.estado_pago).toBe('pagado')
    }
  })

  it('algunas cargas tienen un documento faltante y las boletas cuadran', () => {
    expect(datos.cargas.some((c) => !c.boleta)).toBe(true)
    expect(datos.cargas.some((c) => !c.comprobante)).toBe(true)
    for (const c of datos.cargas) if (c.boleta) expect(c.boleta.neto + c.boleta.iva).toBe(c.boleta.total)
  })

  it('pasajeros y teléfonos claramente ficticios; códigos únicos', () => {
    for (const v of datos.viajes) expect(v.telefono_pasajero).toMatch(/^\+56 9 1234 56\d{2}$/)
    expect(new Set(datos.viajes.map((v) => v.codigo)).size).toBe(datos.viajes.length)
  })

  it('cierra la liquidación del mes anterior del conductor principal', () => {
    const [liq] = datos.liquidaciones
    const r = delConductor('2026-10')
    expect(liq).toMatchObject({ conductor_id: IDS_DEMO.conductor, anio: 2026, mes: 10, estado: 'cerrada', pendiente: r.pendiente })
  })
})
