import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { SelectorMes } from './SelectorMes'

function Controlado({ alCambiar }: { alCambiar?: (v: string) => void }) {
  const [valor, setValor] = useState('2026-11')
  return (
    <SelectorMes
      valor={valor}
      minimo="2026-01"
      maximo="2026-11"
      alCambiar={(v) => {
        setValor(v)
        alCambiar?.(v)
      }}
    />
  )
}

describe('SelectorMes', () => {
  it('muestra el mes en texto y deshabilita "Mes siguiente" en el máximo', () => {
    render(<Controlado />)
    expect(screen.getByRole('group', { name: 'Mes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Noviembre 2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled()
  })

  it('las flechas cambian de mes', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Controlado alCambiar={alCambiar} />)
    await usuario.click(screen.getByRole('button', { name: 'Mes anterior' }))
    expect(alCambiar).toHaveBeenLastCalledWith('2026-10')
    expect(screen.getByRole('button', { name: 'Octubre 2026' })).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    expect(alCambiar).toHaveBeenLastCalledWith('2026-11')
  })

  it('el nombre abre la lista de meses del rango y permite elegir', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    render(<Controlado alCambiar={alCambiar} />)
    const disparador = screen.getByRole('button', { name: 'Noviembre 2026' })
    await usuario.click(disparador)
    expect(disparador).toHaveAttribute('aria-expanded', 'true')
    const lista = screen.getByRole('list', { name: 'Elige un mes' })
    expect(lista.querySelectorAll('button')).toHaveLength(11)
    expect(lista.querySelector('[aria-current="true"]')).toHaveTextContent('Noviembre 2026')
    await usuario.click(screen.getByRole('button', { name: 'Marzo 2026' }))
    expect(alCambiar).toHaveBeenLastCalledWith('2026-03')
    expect(screen.queryByRole('list', { name: 'Elige un mes' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Marzo 2026' })).toHaveFocus()
  })

  it('Esc cierra la lista y devuelve el foco', async () => {
    const usuario = userEvent.setup()
    render(<Controlado />)
    await usuario.click(screen.getByRole('button', { name: 'Noviembre 2026' }))
    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('list', { name: 'Elige un mes' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Noviembre 2026' })).toHaveFocus()
  })
})
