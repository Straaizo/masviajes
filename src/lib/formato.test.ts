import {
  formatearCLP,
  formatearCronometro,
  formatearFecha,
  formatearKm,
  formatearLitros,
  formatearOdometro,
  formatearPatente,
} from './formato'

describe('formato Chile', () => {
  it('CLP sin decimales con punto de miles', () => {
    expect(formatearCLP(41256)).toBe('$41.256')
    expect(formatearCLP(1230)).toBe('$1.230')
    expect(formatearCLP(41255.6)).toBe('$41.256')
    expect(formatearCLP(0)).toBe('$0')
  })

  it('km y litros con coma decimal', () => {
    expect(formatearKm(128.4)).toBe('128,4 km')
    expect(formatearLitros(38.2)).toBe('38,2 L')
    expect(formatearKm(1234.5)).toBe('1.234,5 km')
  })

  it('odómetro con punto de miles', () => {
    expect(formatearOdometro(84312)).toBe('84.312 km')
  })

  it('fecha en español con mayúscula inicial', () => {
    expect(formatearFecha('2026-11-27T15:00:00Z')).toBe('Viernes 27 de noviembre')
  })

  it('patente con separador', () => {
    expect(formatearPatente('rtjk45')).toBe('RTJK·45')
    expect(formatearPatente('RT-JK-45')).toBe('RTJK·45')
    expect(formatearPatente('AB1234')).toBe('AB·12·34')
  })

  it('cronómetro HH:MM:SS', () => {
    expect(formatearCronometro(3725)).toBe('01:02:05')
    expect(formatearCronometro(-5)).toBe('00:00:00')
  })
})
