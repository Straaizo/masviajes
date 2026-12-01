import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Boton } from './Boton'
import { Modal } from './Modal'

function Ejemplo({ cerrarConFondo }: { cerrarConFondo?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <Boton onClick={() => setAbierto(true)}>Eliminar pórtico</Boton>
      <Modal
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="¿Eliminar el pórtico?"
        descripcion="Podrás deshacerlo durante unos segundos."
        tamano="confirmacion"
        cerrarConFondo={cerrarConFondo}
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setAbierto(false)}>
              Cancelar
            </Boton>
            <Boton variante="peligro-solido">Eliminar</Boton>
          </>
        }
      />
    </>
  )
}

describe('Modal', () => {
  it('cerrado no muestra contenido', () => {
    render(<Ejemplo />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('abre como dialog con nombre y descripción, y enfoca el botón seguro', async () => {
    const usuario = userEvent.setup()
    render(<Ejemplo />)
    await usuario.click(screen.getByRole('button', { name: 'Eliminar pórtico' }))
    const dialogo = screen.getByRole('dialog', { name: '¿Eliminar el pórtico?' })
    expect(dialogo).toHaveAttribute('open')
    expect(dialogo).toHaveAccessibleDescription('Podrás deshacerlo durante unos segundos.')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
  })

  it('Esc cierra y el foco vuelve al botón que lo abrió', async () => {
    const usuario = userEvent.setup()
    render(<Ejemplo />)
    const abrir = screen.getByRole('button', { name: 'Eliminar pórtico' })
    await usuario.click(abrir)
    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(abrir).toHaveFocus()
  })

  it('el botón Cerrar cierra', async () => {
    const usuario = userEvent.setup()
    render(<Ejemplo />)
    await usuario.click(screen.getByRole('button', { name: 'Eliminar pórtico' }))
    await usuario.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('clic en el fondo cierra salvo cerrarConFondo={false}', async () => {
    const usuario = userEvent.setup()
    const { unmount } = render(<Ejemplo />)
    await usuario.click(screen.getByRole('button', { name: 'Eliminar pórtico' }))
    await usuario.click(screen.getByRole('dialog'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    unmount()

    render(<Ejemplo cerrarConFondo={false} />)
    await usuario.click(screen.getByRole('button', { name: 'Eliminar pórtico' }))
    await usuario.click(screen.getByRole('dialog'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
