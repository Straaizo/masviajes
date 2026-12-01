import type { Tarifa, TarifaFijaPasajero, TarifaVariable } from '@/tipos/modelo'
import {
  calcularCobroViaje,
  calcularPagoMovil,
  calcularTarifaFijaPasajero,
  calcularTarifaVariable,
  calcularValor,
  comisionAplicada,
  elegirTarifa,
  extraerComuna,
  generarComentario,
  horaDeInstante,
  instantesDesdeHoras,
  minutosDelDia,
  minutosEntreHoras,
  minutosEntreInstantes,
  montoPasajero,
  tarifaCubrePasajeros,
  tarifaVigente,
} from './tarifas'

const config = { comision_conductor_pct_defecto: 20 }

const base = {
  empresa_id: 'e1',
  activa: true,
  vigente_desde: '2026-01-01',
  vigente_hasta: null,
  comision_conductor_tipo: 'porcentaje' as const,
  comision_conductor_valor: null,
}

const variable: TarifaVariable = {
  ...base,
  id: 't-var',
  nombre: 'General',
  modelo: 'variable',
  bajada: 2000,
  costo_km: 700,
  costo_minuto: 150,
  pasajeros_min: null,
  pasajeros_max: null,
}

const fija: TarifaFijaPasajero = {
  ...base,
  id: 't-fija',
  nombre: 'Turno planta',
  modelo: 'fija_pasajero',
  minutos_incluidos: 45,
  costo_minuto_extra: 230,
  pasajeros: [
    { nombre_pasajero: 'Ana Castro', monto: 19000 },
    { nombre_pasajero: 'Bruno Díaz', monto: 22000 },
  ],
}

describe('minutos del viaje', () => {
  it('convierte HH:mm a minutos del día y rechaza formatos inválidos', () => {
    expect(minutosDelDia('00:00')).toBe(0)
    expect(minutosDelDia('23:59')).toBe(1439)
    expect(minutosDelDia('7:30')).toBeNull()
    expect(minutosDelDia('24:00')).toBeNull()
    expect(minutosDelDia('12:60')).toBeNull()
  })

  it('calcula minutos entre horas del mismo día', () => {
    expect(minutosEntreHoras('08:15', '09:02')).toBe(47)
    expect(minutosEntreHoras('10:00', '10:00')).toBe(0)
  })

  it('cruza la medianoche cuando el término es menor que el inicio', () => {
    expect(minutosEntreHoras('23:40', '00:25')).toBe(45)
    expect(minutosEntreHoras('22:00', '01:30')).toBe(210)
  })

  it('horas inválidas dan 0 minutos', () => {
    expect(minutosEntreHoras('xx', '10:00')).toBe(0)
  })

  it('arma instantes con el término al día siguiente si cruza la medianoche', () => {
    const { inicio_at, fin_at } = instantesDesdeHoras('2026-10-31', '23:30', '00:20')
    expect(minutosEntreInstantes(inicio_at, fin_at)).toBe(50)
    const fin = new Date(fin_at)
    expect([fin.getFullYear(), fin.getMonth() + 1, fin.getDate()]).toEqual([2026, 11, 1])
    expect(horaDeInstante(inicio_at)).toBe('23:30')
    expect(horaDeInstante(fin_at)).toBe('00:20')
  })

  it('minutos entre instantes nunca es negativo', () => {
    expect(minutosEntreInstantes('2026-10-01T12:00:00Z', '2026-10-01T11:00:00Z')).toBe(0)
    expect(minutosEntreInstantes('2026-10-01T12:00:00Z', '2026-10-01T12:30:29Z')).toBe(30)
  })
})

describe('tarifa variable', () => {
  it('Pago Móvil = bajada + km × costo_km + minutos × costo_minuto + peaje + estacionamiento', () => {
    const d = calcularTarifaVariable(variable, { km: 23.4, minutos: 41, peaje: 2350, estacionamiento: 1500 })
    // 2000 + 16380 + 6150 + 2350 + 1500
    expect(d.total).toBe(28380)
    expect(d).toMatchObject({ modelo: 'variable', bajada: 2000, monto_km: 16380, monto_minutos: 6150, minutos_cobrados: 41 })
    expect(d.requiere_manual).toBe(false)
  })

  it('redondea el total a entero', () => {
    const d = calcularTarifaVariable({ ...variable, costo_km: 655 }, { km: 10.1, minutos: 0, peaje: 0, estacionamiento: 0 })
    // 2000 + 6615.5 → 8616 (redondeo del total)
    expect(d.total).toBe(8616)
  })
})

describe('tarifa fija por pasajero', () => {
  it('cobra el monto del pasajero sin extra dentro de los minutos incluidos', () => {
    const d = calcularTarifaFijaPasajero(fija, { nombre_pasajero: 'Ana Castro', km: 30, minutos: 45, peaje: 2000, estacionamiento: 0 })
    expect(d.total).toBe(21000)
    expect(d.minutos_cobrados).toBe(0)
  })

  it('suma los minutos que exceden los incluidos', () => {
    const d = calcularTarifaFijaPasajero(fija, { nombre_pasajero: 'bruno diaz', km: 30, minutos: 60, peaje: 1800, estacionamiento: 500 })
    // 22000 + 15 × 230 + 1800 + 500
    expect(d.total).toBe(27750)
    expect(d).toMatchObject({ monto_pasajero: 22000, minutos_cobrados: 15, monto_minutos: 3450 })
  })

  it('si el pasajero no está en la lista, el cobro es manual', () => {
    const d = calcularTarifaFijaPasajero(fija, { nombre_pasajero: 'Otra Persona', km: 30, minutos: 30, peaje: 0, estacionamiento: 0 })
    expect(d.total).toBeNull()
    expect(d.requiere_manual).toBe(true)
    expect(d.motivo_manual).toBe('pasajero_no_listado')
  })

  it('busca al pasajero sin tildes, mayúsculas ni espacios extra', () => {
    expect(montoPasajero(fija, '  ANA   castro ')).toBe(19000)
    expect(montoPasajero(fija, '')).toBeNull()
  })
})

describe('calcularPagoMovil', () => {
  const datos = { km: 10, minutos: 20, peaje: 0, estacionamiento: 0 }

  it('sin tarifa (particular) exige monto manual', () => {
    const d = calcularPagoMovil(null, datos)
    expect(d.total).toBeNull()
    expect(d).toMatchObject({ modelo: 'manual', requiere_manual: true, motivo_manual: 'sin_tarifa' })
  })

  it('el monto manual es el Pago Móvil total (no suma peaje)', () => {
    const d = calcularPagoMovil(null, { ...datos, peaje: 3000, pago_movil_manual: 25000 })
    expect(d.total).toBe(25000)
    expect(d.peaje).toBe(3000)
  })

  it('el monto manual prevalece sobre la tarifa y queda marcado', () => {
    const d = calcularPagoMovil(variable, { ...datos, pago_movil_manual: 30000 })
    expect(d.total).toBe(30000)
    expect(d.requiere_manual).toBe(true)
  })

  it('pasajero fuera de lista con monto manual', () => {
    const d = calcularPagoMovil(fija, { ...datos, nombre_pasajero: 'Nadie', pago_movil_manual: 30000 })
    expect(d.total).toBe(30000)
    expect(d.motivo_manual).toBe('pasajero_no_listado')
  })
})

describe('elección de tarifa', () => {
  const t14: TarifaVariable = { ...variable, id: 't14', nombre: '1 a 4', pasajeros_min: 1, pasajeros_max: 4 }
  const t57: TarifaVariable = { ...variable, id: 't57', nombre: '5 a 7', pasajeros_min: 5, pasajeros_max: 7 }
  const otra: TarifaVariable = { ...variable, id: 'otra', empresa_id: 'e2' }

  it('elige la variante que cubre la cantidad de pasajeros', () => {
    const tarifas: Tarifa[] = [t14, t57, otra]
    expect(elegirTarifa(tarifas, { empresa_id: 'e1', pasajeros: 3, fecha: '2026-11-01' })?.id).toBe('t14')
    expect(elegirTarifa(tarifas, { empresa_id: 'e1', pasajeros: 6, fecha: '2026-11-01' })?.id).toBe('t57')
  })

  it('si ninguna variante cubre, usa la primera sin rango; si no hay, la primera', () => {
    expect(elegirTarifa([t14, variable], { empresa_id: 'e1', pasajeros: 9, fecha: '2026-11-01' })?.id).toBe('t-var')
    expect(elegirTarifa([t14, t57], { empresa_id: 'e1', pasajeros: 9, fecha: '2026-11-01' })?.id).toBe('t14')
  })

  it('ignora tarifas inactivas, de otra empresa o fuera de vigencia', () => {
    const inactiva = { ...variable, id: 'inactiva', activa: false }
    const vencida = { ...variable, id: 'vencida', vigente_hasta: '2026-06-30' }
    const futura = { ...variable, id: 'futura', vigente_desde: '2027-01-01' }
    expect(elegirTarifa([inactiva, vencida, futura, otra], { empresa_id: 'e1', pasajeros: 1, fecha: '2026-11-01' })).toBeNull()
  })

  it('empresa sin tarifas → null (cobro manual)', () => {
    expect(elegirTarifa([variable], { empresa_id: 'particular', pasajeros: 1, fecha: '2026-11-01' })).toBeNull()
  })

  it('vigencia y cobertura de pasajeros', () => {
    expect(tarifaVigente({ vigente_desde: '2026-01-01', vigente_hasta: '2026-12-31' }, '2026-12-31')).toBe(true)
    expect(tarifaVigente({ vigente_desde: '2026-01-01', vigente_hasta: null }, '2025-12-31')).toBe(false)
    expect(tarifaCubrePasajeros(t14, 4)).toBe(true)
    expect(tarifaCubrePasajeros(t14, 5)).toBe(false)
    expect(tarifaCubrePasajeros(fija, 12)).toBe(true)
  })
})

describe('Valor (comisión del conductor)', () => {
  it('usa el % por defecto si la tarifa no define uno', () => {
    expect(calcularValor(28380, variable, config)).toBe(5676)
    expect(comisionAplicada(null, config)).toEqual({ tipo: 'porcentaje', valor: 20 })
  })

  it('usa el % de la tarifa', () => {
    expect(calcularValor(10001, { comision_conductor_tipo: 'porcentaje', comision_conductor_valor: 25 }, config)).toBe(2500)
  })

  it('redondea al entero más cercano', () => {
    expect(calcularValor(12345, null, config)).toBe(2469)
    expect(calcularValor(12348, null, config)).toBe(2470)
  })

  it('si la comisión es un monto, usa ese monto', () => {
    expect(calcularValor(50000, { comision_conductor_tipo: 'monto', comision_conductor_valor: 7000 }, config)).toBe(7000)
  })
})

describe('comentario de pago', () => {
  it('extrae la comuna del último tramo de la dirección', () => {
    expect(extraerComuna('Av. Apoquindo 4500, Las Condes')).toBe('Las Condes')
    expect(extraerComuna('Aeropuerto AMB, Pudahuel ')).toBe('Pudahuel')
    expect(extraerComuna('Maipú')).toBe('Maipú')
  })

  it('agrega la cantidad de pasajeros solo si hay más de 1', () => {
    expect(generarComentario('Los Leones 1200, Ñuñoa', 'Aeropuerto AMB, Pudahuel', 1)).toBe('Traslado Ñuñoa a Pudahuel')
    expect(generarComentario('Los Leones 1200, Ñuñoa', 'Aeropuerto AMB, Pudahuel', 3)).toBe(
      'Traslado Ñuñoa a Pudahuel (3 pasajeros)',
    )
  })

  it('no genera comentario sin origen o destino', () => {
    expect(generarComentario('', 'Aeropuerto AMB, Pudahuel', 1)).toBe('')
    expect(generarComentario('Los Leones 1200, Ñuñoa', '  ', 2)).toBe('')
  })
})

describe('calcularCobroViaje', () => {
  it('calcula Pago Móvil y Valor con la tarifa', () => {
    const r = calcularCobroViaje({ tarifa: variable, config, km: 23.4, minutos: 41, peaje: 2350, estacionamiento: 1500 })
    expect(r).toMatchObject({ pago_movil: 28380, valor: 5676, monto_manual: false, valor_manual: false })
  })

  it('Valor manual sobrescribe la comisión y queda marcado', () => {
    const r = calcularCobroViaje({ tarifa: variable, config, km: 10, minutos: 10, peaje: 0, estacionamiento: 0, valor_manual: 3000 })
    expect(r.valor).toBe(3000)
    expect(r.valor_manual).toBe(true)
  })

  it('particular sin monto: Pago Móvil y Valor nulos', () => {
    const r = calcularCobroViaje({ tarifa: null, config, km: 10, minutos: 10, peaje: 0, estacionamiento: 0 })
    expect(r.pago_movil).toBeNull()
    expect(r.valor).toBeNull()
    expect(r.monto_manual).toBe(true)
  })

  it('particular con monto redondo', () => {
    const r = calcularCobroViaje({ tarifa: null, config, km: 10, minutos: 10, peaje: 0, estacionamiento: 0, pago_movil_manual: 20000 })
    expect(r.pago_movil).toBe(20000)
    expect(r.valor).toBe(4000)
  })
})
