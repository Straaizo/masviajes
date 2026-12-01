import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Stepper } from './Stepper'

function Controlado({ inicial = 3, alCambiar }: { inicial?: number; alCambiar?: (n: number) => void }) {
  const [valor, setValor] = useState(inicial)
  return (
    <Stepper
      etiqueta="N.º de pasajeros"
      valor={valor}
      min={1}
      max={5}
      etiquetaQuitar="Quitar un pasajero"
      etiquetaAgregar="Agregar un pasajero"
      alCambiar={(n) => {
        setValor(n)
        alCambiar?.(n)
      }}
    />
  )
}

describe('Stepper', () => {
  it('es un grupo con input etiquetado y botones con nombre accesible', () => {
    render(<Controlado />)
    expect(screen.getByRole('group', { name: 'N.º de pasajeros' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'N.º de pasajeros' })).toHaveValue('3')
    expect(screen.getByRole('textbox')).toHaveAttribute('inputmode', 'numeric')
  })

  it('suma y resta con los botones', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Controlado alCambiar={alCambiar} />)
    await usuario.click(screen.getByRole('button', { name: 'Agregar un pasajero' }))
    expect(screen.getByRole('textbox')).toHaveValue('4')
    await usuario.click(screen.getByRole('button', { name: 'Quitar un pasajero' }))
    await usuario.click(screen.getByRole('button', { name: 'Quitar un pasajero' }))
    expect(alCambiar).toHaveBeenLastCalledWith(2)
  })

  it('deshabilita los botones en el mínimo y el máximo', async () => {
    const usuario = userEvent.setup()
    render(<Controlado inicial={1} />)
    expect(screen.getByRole('button', { name: 'Quitar un pasajero' })).toBeDisabled()
    for (let i = 0; i < 4; i++) await usuario.click(screen.getByRole('button', { name: 'Agregar un pasajero' }))
    expect(screen.getByRole('textbox')).toHaveValue('5')
    expect(screen.getByRole('button', { name: 'Agregar un pasajero' })).toBeDisabled()
  })

  it('al escribir fuera de rango limita el valor al salir', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Controlado alCambiar={alCambiar} />)
    const input = screen.getByRole('textbox')
    await usuario.clear(input)
    await usuario.type(input, '9')
    await usuario.tab()
    expect(alCambiar).toHaveBeenLastCalledWith(5)
    expect(input).toHaveValue('5')
  })
})
