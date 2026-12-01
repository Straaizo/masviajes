import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { SelectorChips } from './SelectorChips'

const niveles = [
  { valor: '1/4', etiqueta: '1/4' },
  { valor: '1/2', etiqueta: '1/2' },
  { valor: 'lleno', etiqueta: 'Lleno' },
] as const
type Nivel = (typeof niveles)[number]['valor']

function Envoltorio({ inicial = null }: { inicial?: Nivel | null }) {
  const [valor, setValor] = useState<Nivel | null>(inicial)
  return (
    <SelectorChips etiqueta="Nivel de combustible" opciones={niveles} valor={valor} alCambiar={setValor} concepto="combustible" />
  )
}

describe('SelectorChips', () => {
  it('expone radiogroup con la etiqueta como nombre', () => {
    render(<Envoltorio />)
    expect(screen.getByRole('radiogroup', { name: 'Nivel de combustible' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
  })

  it('sin valor: nada marcado y el primero es el único tabulable', () => {
    render(<Envoltorio />)
    const radios = screen.getAllByRole('radio')
    for (const r of radios) expect(r).toHaveAttribute('aria-checked', 'false')
    expect(radios.map((r) => r.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
  })

  it('clic selecciona y marca aria-checked', async () => {
    const usuario = userEvent.setup()
    render(<Envoltorio />)
    await usuario.click(screen.getByRole('radio', { name: '1/2' }))
    expect(screen.getByRole('radio', { name: '1/2' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: '1/4' })).toHaveAttribute('aria-checked', 'false')
  })

  it('flechas izquierda/derecha mueven la selección con vuelta circular', async () => {
    const usuario = userEvent.setup()
    render(<Envoltorio inicial="lleno" />)
    await usuario.tab()
    expect(screen.getByRole('radio', { name: 'Lleno' })).toHaveFocus()
    await usuario.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: '1/4' })).toHaveFocus()
    expect(screen.getByRole('radio', { name: '1/4' })).toHaveAttribute('aria-checked', 'true')
    await usuario.keyboard('{ArrowLeft}')
    expect(screen.getByRole('radio', { name: 'Lleno' })).toHaveAttribute('aria-checked', 'true')
  })

  it('Tab sale del grupo en un solo paso', async () => {
    const usuario = userEvent.setup()
    render(
      <>
        <Envoltorio inicial="1/2" />
        <button type="button">Siguiente</button>
      </>,
    )
    await usuario.tab()
    await usuario.tab()
    expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveFocus()
  })

  it('muestra el error y marca el grupo inválido', () => {
    render(
      <SelectorChips etiqueta="Nivel" opciones={niveles} valor={null} alCambiar={() => {}} error="Elige el nivel" />,
    )
    const grupo = screen.getByRole('radiogroup', { name: 'Nivel' })
    expect(grupo).toHaveAttribute('aria-invalid', 'true')
    expect(grupo).toHaveAccessibleDescription('Elige el nivel')
  })
})
