import {
  calcularIva,
  desglosarTotal,
  formatearTelefono,
  validarBoleta,
  validarCompletarViaje,
  validarHora,
  validarKm,
  validarMontoPesos,
  validarMontoPositivo,
  validarPasajeros,
  validarTelefono,
  type DatosValidarViaje,
} from './validaciones'

describe('km', () => {
  it.each([0, 12, 12.5, 100.1])('%s km es válido', (km) => expect(validarKm(km)).toBeNull())
  it('rechaza negativos, más de 1 decimal y vacío', () => {
    expect(validarKm(-1)).toMatch(/negativos/)
    expect(validarKm(12.34)).toMatch(/1 decimal/)
    expect(validarKm(null)).toMatch(/Ingresa/)
    expect(validarKm(null, false)).toBeNull()
  })
})

describe('montos en pesos', () => {
  it('peaje y estacionamiento: enteros ≥ 0 (no en miles)', () => {
    expect(validarMontoPesos(2350, 'el peaje')).toBeNull()
    expect(validarMontoPesos(0, 'el peaje')).toBeNull()
    expect(validarMontoPesos(2.35, 'el peaje')).toMatch(/sin decimales/)
    expect(validarMontoPesos(-10, 'el peaje')).toMatch(/negativo/)
    expect(validarMontoPesos(null, 'el peaje')).toBeNull()
    expect(validarMontoPesos(null, 'el peaje', true)).toBe('Ingresa el peaje')
  })

  it('monto positivo', () => {
    expect(validarMontoPositivo(0, 'el cobro')).toMatch(/mayor que cero/)
    expect(validarMontoPositivo(15000, 'el cobro')).toBeNull()
  })
})

describe('horas y pasajeros', () => {
  it('hora de término obligatoria y con formato', () => {
    expect(validarHora('', 'hora de término')).toBe('Ingresa la hora de término')
    expect(validarHora('25:00', 'hora de término')).toMatch(/HH:mm/)
    expect(validarHora('00:15', 'hora de término')).toBeNull()
  })

  it('al menos 1 pasajero entero', () => {
    expect(validarPasajeros(0)).not.toBeNull()
    expect(validarPasajeros(1.5)).not.toBeNull()
    expect(validarPasajeros(7)).toBeNull()
  })
})

describe('teléfono', () => {
  it.each([
    ['912345678', '+56 9 1234 5678'],
    ['+56912345678', '+56 9 1234 5678'],
    ['56 9 1234 5678', '+56 9 1234 5678'],
    ['+56 9 1234 5678', '+56 9 1234 5678'],
    ['12345678', '+56 9 1234 5678'],
    ['+54 9 11 2345 6789', '+5491123456789'],
  ])('%s → %s', (entrada, salida) => expect(formatearTelefono(entrada)).toBe(salida))

  it('acepta chilenos y extranjeros; rechaza incompletos', () => {
    expect(validarTelefono('+56 9 1234 5678')).toBeNull()
    expect(validarTelefono('+1 415 555 0100')).toBeNull()
    expect(validarTelefono('1234')).toMatch(/Ejemplo/)
    expect(validarTelefono('')).toBeNull()
    expect(validarTelefono('', true)).toBe('Ingresa el teléfono')
  })
})

describe('completar viaje', () => {
  const validos: DatosValidarViaje = {
    hora_inicio: '23:40',
    hora_termino: '00:25',
    km: 31.2,
    peaje: 2350,
    estacionamiento: 0,
    pasajeros: 2,
    medio_pago: 'transferencia',
    telefono_pasajero: '+56 9 1234 5610',
    requiere_monto_manual: false,
  }

  it('datos válidos no tienen errores (cruce de medianoche permitido)', () => {
    expect(validarCompletarViaje(validos)).toEqual({})
  })

  it('reporta cada campo inválido', () => {
    const errores = validarCompletarViaje({
      ...validos,
      hora_termino: '',
      km: -2,
      peaje: 1.5,
      pasajeros: 0,
      medio_pago: null,
      requiere_monto_manual: true,
      pago_movil_manual: null,
    })
    expect(Object.keys(errores).sort()).toEqual(['hora_termino', 'km', 'medio_pago', 'pago_movil_manual', 'pasajeros', 'peaje'])
  })
})

describe('boleta de combustible', () => {
  it('neto + IVA = total (±1) sin avisos', () => {
    expect(validarBoleta({ neto: 67227, iva: 12773, total: 80000 })).toEqual({ error: null, aviso: null })
    expect(validarBoleta({ neto: 67227, iva: 12773, total: 80001 }).error).toBeNull()
  })

  it('bloquea si neto + IVA no coincide con el total', () => {
    expect(validarBoleta({ neto: 67227, iva: 12773, total: 80010 }).error).toMatch(/no coincide/)
  })

  it('avisa (sin bloquear) si el IVA no es el 19 % del neto', () => {
    const r = validarBoleta({ neto: 70000, iva: 10000, total: 80000 })
    expect(r.error).toBeNull()
    expect(r.aviso).toMatch(/19 %/)
  })

  it('montos inválidos son error', () => {
    expect(validarBoleta({ neto: -1, iva: 0, total: -1 }).error).not.toBeNull()
  })

  it('IVA y desglose desde el total', () => {
    expect(calcularIva(67227)).toBe(12773)
    expect(desglosarTotal(80000)).toEqual({ neto: 67227, iva: 12773 })
  })
})
