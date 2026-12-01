import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Casilla } from './Casilla'

function Controlada({ alCambiar }: { alCambiar?: (b: boolean) => void }) {
  const [marcada, setMarcada] = useState(false)
  return (
    <Casilla
      etiqueta="Recordarme"
      descripcion="En este dispositivo"
      marcada={marcada}
      alCambiar={(b) => {
        setMarcada(b)
        alCambiar?.(b)
      }}
    />
  )
}

describe('Casilla', () => {
  it('checkbox nativo con etiqueta y descripción', () => {
    render(<Controlada />)
    const casilla = screen.getByRole('checkbox', { name: 'Recordarme' })
    expect(casilla).not.toBeChecked()
    expect(casilla).toHaveAccessibleDescription('En este dispositivo')
  })

  it('al presionar la etiqueta alterna el estado; Espacio también', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Controlada alCambiar={alCambiar} />)
    await usuario.click(screen.getByText('Recordarme'))
    expect(screen.getByRole('checkbox')).toBeChecked()
    expect(alCambiar).toHaveBeenLastCalledWith(true)
    expect(screen.getByRole('checkbox')).toHaveFocus()
    await usuario.keyboard(' ')
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('estado indeterminado y deshabilitado', () => {
    render(<Casilla etiqueta="Seleccionar todas" marcada={false} indeterminada deshabilitada alCambiar={() => {}} />)
    const casilla = screen.getByRole('checkbox', { name: 'Seleccionar todas' })
    expect(casilla).toBePartiallyChecked()
    expect(casilla).toBeDisabled()
  })
})
