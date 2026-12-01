import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ControlSegmentado } from './ControlSegmentado'

const opciones = [
  { valor: 'viaje', etiqueta: 'Viaje' },
  { valor: 'transporte', etiqueta: 'Transporte de carga' },
] as const

const nada = () => {}

describe('ControlSegmentado', () => {
  it('agrupa con role radiogroup y aria-label', () => {
    render(<ControlSegmentado etiqueta="Tipo de viaje" opciones={opciones} valor="viaje" alCambiar={nada} />)
    expect(screen.getByRole('radiogroup', { name: 'Tipo de viaje' })).toBeInTheDocument()
  })

  it('marca aria-checked solo en la opción activa y solo ella es tabulable', () => {
    render(<ControlSegmentado etiqueta="Tipo de viaje" opciones={opciones} valor="viaje" alCambiar={nada} />)
    const viaje = screen.getByRole('radio', { name: 'Viaje' })
    const transporte = screen.getByRole('radio', { name: 'Transporte de carga' })
    expect(viaje).toHaveAttribute('aria-checked', 'true')
    expect(transporte).toHaveAttribute('aria-checked', 'false')
    expect(viaje).toHaveAttribute('tabindex', '0')
    expect(transporte).toHaveAttribute('tabindex', '-1')
  })

  it('llama alCambiar con el valor al hacer clic', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<ControlSegmentado etiqueta="Tipo de viaje" opciones={opciones} valor="viaje" alCambiar={alCambiar} />)
    await usuario.click(screen.getByRole('radio', { name: 'Transporte de carga' }))
    expect(alCambiar).toHaveBeenCalledWith('transporte')
  })

  it('las flechas mueven la selección y el foco', async () => {
    const usuario = userEvent.setup()
    function Envoltorio() {
      const [valor, setValor] = useState<'viaje' | 'transporte'>('viaje')
      return <ControlSegmentado etiqueta="Tipo de viaje" opciones={opciones} valor={valor} alCambiar={setValor} />
    }
    render(<Envoltorio />)
    await usuario.tab()
    expect(screen.getByRole('radio', { name: 'Viaje' })).toHaveFocus()
    await usuario.keyboard('{ArrowRight}')
    const transporte = screen.getByRole('radio', { name: 'Transporte de carga' })
    expect(transporte).toHaveFocus()
    expect(transporte).toHaveAttribute('aria-checked', 'true')
  })

  it('todos los botones son type="button"', () => {
    render(<ControlSegmentado etiqueta="Tipo de viaje" opciones={opciones} valor="viaje" alCambiar={nada} />)
    for (const b of screen.getAllByRole('radio')) expect(b).toHaveAttribute('type', 'button')
  })
})
