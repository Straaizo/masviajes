import { calcularDv, formatearRut, validarIdentificador, validarRut } from './rut'

describe('RUT', () => {
  it('calcula dígito verificador', () => {
    expect(calcularDv('12345678')).toBe('5')
    expect(calcularDv('11111111')).toBe('1')
    expect(calcularDv('10000013')).toBe('K')
  })

  it('valida con y sin formato', () => {
    expect(validarRut('12.345.678-5')).toBe(true)
    expect(validarRut('123456785')).toBe(true)
    expect(validarRut('10.000.013-k')).toBe(true)
    expect(validarRut('12.345.678-0')).toBe(false)
    expect(validarRut('')).toBe(false)
    expect(validarRut('1-9')).toBe(false)
  })

  it('formatea', () => {
    expect(formatearRut('123456785')).toBe('12.345.678-5')
  })

  it('identificador acepta RUT o correo', () => {
    expect(validarIdentificador('conductor@flota.cl')).toBe(true)
    expect(validarIdentificador('12.345.678-5')).toBe(true)
    expect(validarIdentificador('hola')).toBe(false)
  })
})
