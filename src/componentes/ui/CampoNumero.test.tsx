import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { formatearNumeroCampo, parsearNumero } from '@/lib/numero'
import { CampoNumero } from './CampoNumero'

function Envoltorio({
  inicial = null,
  decimales = 0,
  alCambiar,
  min,
  max,
}: {
  inicial?: number | null
  decimales?: number
  alCambiar?: (v: number | null) => void
  min?: number
  max?: number
}) {
  const [valor, setValor] = useState<number | null>(inicial)
  return (
    <CampoNumero
      etiqueta="Litros"
      unidad="L"
      decimales={decimales}
      valor={valor}
      min={min}
      max={max}
      alCambiar={(v) => {
        setValor(v)
        alCambiar?.(v)
      }}
    />
  )
}

describe('parsearNumero / formatearNumeroCampo', () => {
  it.each([
    ['38,2', 1, 38.2],
    ['84.312', 0, 84312],
    ['1.234,56', 2, 1234.56],
    ['38.2', 1, 38.2],
    ['', 1, null],
    ['abc', 0, null],
    ['38,25', 1, 38.3],
  ])('"%s" con %i decimales → %s', (texto, decimales, esperado) => {
    expect(parsearNumero(texto, decimales)).toBe(esperado)
  })

  it('formatea con punto de miles y coma decimal', () => {
    expect(formatearNumeroCampo(84312)).toBe('84.312')
    expect(formatearNumeroCampo(38.2, 1)).toBe('38,2')
    expect(formatearNumeroCampo(38, 1)).toBe('38')
    expect(formatearNumeroCampo(null)).toBe('')
  })
})

describe('CampoNumero', () => {
  it('usa inputMode decimal si hay decimales y numeric si no', () => {
    const { unmount } = render(<Envoltorio decimales={1} />)
    expect(screen.getByLabelText('Litros')).toHaveAttribute('inputmode', 'decimal')
    unmount()
    render(<Envoltorio decimales={0} />)
    expect(screen.getByLabelText('Litros')).toHaveAttribute('inputmode', 'numeric')
  })

  it('acepta coma decimal chilena y devuelve number', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Envoltorio decimales={1} alCambiar={alCambiar} />)
    await usuario.type(screen.getByLabelText('Litros'), '38,2')
    expect(alCambiar).toHaveBeenLastCalledWith(38.2)
  })

  it('formatea al salir del campo', async () => {
    const usuario = userEvent.setup()
    render(<Envoltorio decimales={0} />)
    const campo = screen.getByLabelText('Litros')
    await usuario.type(campo, '84312')
    await usuario.tab()
    expect(campo).toHaveValue('84.312')
  })

  it('ignora letras y vacío devuelve null', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Envoltorio inicial={5} alCambiar={alCambiar} />)
    const campo = screen.getByLabelText('Litros')
    expect(campo).toHaveValue('5')
    await usuario.clear(campo)
    expect(alCambiar).toHaveBeenLastCalledWith(null)
    await usuario.type(campo, 'a1b')
    expect(campo).toHaveValue('1')
  })

  it('fuera de rango muestra error al salir', async () => {
    const usuario = userEvent.setup()
    render(<Envoltorio min={1} max={200} />)
    const campo = screen.getByLabelText('Litros')
    await usuario.type(campo, '500')
    await usuario.tab()
    expect(campo).toHaveAttribute('aria-invalid', 'true')
    expect(campo).toHaveAccessibleDescription('Ingresa un valor entre 1 y 200')
  })
})
