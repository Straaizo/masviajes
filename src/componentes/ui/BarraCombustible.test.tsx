import { render, screen } from '@testing-library/react'
import { BarraCombustible } from './BarraCombustible'

describe('BarraCombustible', () => {
  it('expone role meter con etiqueta y rango', () => {
    render(<BarraCombustible nivel={0.62} />)
    const medidor = screen.getByRole('meter', { name: 'Combustible' })
    expect(medidor).toHaveAttribute('aria-valuemin', '0')
    expect(medidor).toHaveAttribute('aria-valuemax', '100')
    expect(medidor).toHaveAttribute('aria-valuenow', '62')
    expect(medidor).toHaveAttribute('aria-valuetext', '62%')
  })

  it('acepta etiqueta personalizada', () => {
    render(<BarraCombustible nivel={0.5} etiqueta="Nivel de estanque" />)
    expect(screen.getByRole('meter', { name: 'Nivel de estanque' })).toBeInTheDocument()
  })

  it.each([
    [-0.5, '0'],
    [0, '0'],
    [1, '100'],
    [1.7, '100'],
    [0.875, '88'],
  ])('nivel %s se acota a aria-valuenow=%s', (nivel, esperado) => {
    render(<BarraCombustible nivel={nivel} />)
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', esperado)
  })
})
