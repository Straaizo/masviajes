import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Interruptor } from './Interruptor'

describe('Interruptor', () => {
  it('es un switch con nombre y descripción accesibles', () => {
    render(
      <Interruptor
        etiqueta="Registrar pórticos TAG"
        descripcion="Anota cada pórtico por el que pases"
        activo={false}
        alCambiar={() => {}}
      />,
    )
    const interruptor = screen.getByRole('switch', { name: 'Registrar pórticos TAG' })
    expect(interruptor).toHaveAttribute('aria-checked', 'false')
    expect(interruptor).toHaveAccessibleDescription('Anota cada pórtico por el que pases')
  })

  it('al presionar llama alCambiar con el valor opuesto', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    const { rerender } = render(<Interruptor etiqueta="TAG" activo={false} alCambiar={alCambiar} />)
    await usuario.click(screen.getByRole('switch'))
    expect(alCambiar).toHaveBeenLastCalledWith(true)
    rerender(<Interruptor etiqueta="TAG" activo alCambiar={alCambiar} />)
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
    await usuario.click(screen.getByRole('switch'))
    expect(alCambiar).toHaveBeenLastCalledWith(false)
  })

  it('funciona con teclado (Espacio)', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Interruptor etiqueta="TAG" activo={false} alCambiar={alCambiar} />)
    await usuario.tab()
    await usuario.keyboard(' ')
    expect(alCambiar).toHaveBeenCalledWith(true)
  })

  it('deshabilitado no cambia', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Interruptor etiqueta="TAG" activo={false} alCambiar={alCambiar} deshabilitado />)
    await usuario.click(screen.getByRole('switch'))
    expect(alCambiar).not.toHaveBeenCalled()
  })
})
