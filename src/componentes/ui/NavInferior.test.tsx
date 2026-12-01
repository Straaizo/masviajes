import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { NavInferior } from './NavInferior'

function renderizarEn(ruta: string) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <NavInferior />
    </MemoryRouter>,
  )
}

describe('NavInferior', () => {
  it('muestra 5 enlaces dentro del nav principal', () => {
    renderizarEn('/app')
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    const enlaces = within(nav).getAllByRole('link')
    expect(enlaces).toHaveLength(5)
    expect(enlaces.map((e) => e.textContent)).toEqual(['Hoy', 'Mis viajes', 'Combustible', 'Pagos', 'Perfil'])
    expect(enlaces.map((e) => e.getAttribute('href'))).toEqual([
      '/app',
      '/app/viajes',
      '/app/combustible',
      '/app/pagos',
      '/app/perfil',
    ])
  })

  it.each([
    ['/app', 'Hoy'],
    ['/app/viajes', 'Mis viajes'],
    ['/app/combustible', 'Combustible'],
    ['/app/pagos', 'Pagos'],
    ['/app/perfil', 'Perfil'],
  ])('en %s marca activo solo "%s"', (ruta, activo) => {
    renderizarEn(ruta)
    for (const enlace of screen.getAllByRole('link')) {
      if (enlace.textContent === activo) expect(enlace).toHaveAttribute('aria-current', 'page')
      else expect(enlace).not.toHaveAttribute('aria-current')
    }
  })

  it('Hoy no queda activo en subrutas (end)', () => {
    renderizarEn('/app/viaje/nuevo')
    expect(screen.getByRole('link', { name: 'Hoy' })).not.toHaveAttribute('aria-current')
  })

  it('Mis viajes sigue activo en una subruta', () => {
    renderizarEn('/app/viajes/123')
    expect(screen.getByRole('link', { name: 'Mis viajes' })).toHaveAttribute('aria-current', 'page')
  })
})
