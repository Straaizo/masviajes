import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { PanelPestana, Pestanas } from './Pestanas'

type Columna = 'programados' | 'en_curso' | 'completados'

function Tablero() {
  const [activa, setActiva] = useState<Columna>('programados')
  return (
    <>
      <Pestanas
        id="tablero"
        etiqueta="Estado de los viajes"
        valor={activa}
        alCambiar={setActiva}
        pestanas={[
          { valor: 'programados', etiqueta: 'Programados', contador: 4 },
          { valor: 'en_curso', etiqueta: 'En curso', contador: 1 },
          { valor: 'completados', etiqueta: 'Completados', contador: 7 },
        ]}
      />
      <PanelPestana id="tablero" valor="programados" activo={activa}>
        Lista de programados
      </PanelPestana>
      <PanelPestana id="tablero" valor="en_curso" activo={activa}>
        Lista en curso
      </PanelPestana>
      <PanelPestana id="tablero" valor="completados" activo={activa}>
        Lista de completados
      </PanelPestana>
    </>
  )
}

describe('Pestanas', () => {
  it('tablist con tabs enlazados a sus paneles y contador', () => {
    render(<Tablero />)
    expect(screen.getByRole('tablist', { name: 'Estado de los viajes' })).toBeInTheDocument()
    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(3)
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[0]).toHaveTextContent('Programados4')
    const panel = screen.getByRole('tabpanel', { name: /Programados/ })
    expect(panel).toHaveTextContent('Lista de programados')
    expect(tabs[0]).toHaveAttribute('aria-controls', panel.id)
    expect(screen.queryByText('Lista en curso')).not.toBeInTheDocument()
  })

  it('solo la pestaña activa está en el orden de Tab', () => {
    render(<Tablero />)
    const [a, b, c] = screen.getAllByRole('tab')
    expect(a).toHaveAttribute('tabindex', '0')
    expect(b).toHaveAttribute('tabindex', '-1')
    expect(c).toHaveAttribute('tabindex', '-1')
  })

  it('flechas, Inicio y Fin mueven el foco y activan la pestaña', async () => {
    const usuario = userEvent.setup()
    render(<Tablero />)
    await usuario.tab()
    expect(screen.getByRole('tab', { name: /Programados/ })).toHaveFocus()
    await usuario.keyboard('{ArrowRight}')
    const enCurso = screen.getByRole('tab', { name: /En curso/ })
    expect(enCurso).toHaveFocus()
    expect(enCurso).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Lista en curso')
    await usuario.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(screen.getByRole('tab', { name: /Completados/ })).toHaveFocus()
    await usuario.keyboard('{Home}')
    expect(screen.getByRole('tab', { name: /Programados/ })).toHaveAttribute('aria-selected', 'true')
    await usuario.keyboard('{End}')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Lista de completados')
  })
})
