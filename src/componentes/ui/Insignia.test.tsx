import { render, screen } from '@testing-library/react'
import type { EstadoViaje } from '@/tipos/modelo'
import { Insignia, InsigniaEstado } from './Insignia'

describe('InsigniaEstado', () => {
  const casos: [EstadoViaje, string][] = [
    ['programado', 'Programado'],
    ['en_curso', 'En curso'],
    ['completado', 'Completado'],
    ['cancelado', 'Cancelado'],
  ]

  it.each(casos)('estado %s muestra "%s"', (estado, texto) => {
    render(<InsigniaEstado estado={estado} />)
    expect(screen.getByText(texto)).toBeInTheDocument()
  })
})

describe('Insignia', () => {
  it('renderiza children', () => {
    render(<Insignia tono="tag">TAG manual</Insignia>)
    expect(screen.getByText('TAG manual')).toBeInTheDocument()
  })
})
