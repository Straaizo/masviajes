import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { useSesion } from '@/stores/sesion'
import type { Rol, Usuario } from '@/tipos/modelo'
import { RutaProtegida } from './RutaProtegida'

const usuario = (rol: Rol): Usuario => ({
  id: `u-${rol}`,
  nombre: 'Prueba',
  rut: '11.111.111-1',
  correo: `${rol}@demo.cl`,
  telefono: null,
  rol,
  activo: true,
})

function renderizarEn(ruta: string) {
  const router = createMemoryRouter(
    [
      { path: '/ingreso', element: <p>Ingreso</p> },
      { path: '/app', element: <RutaProtegida rol="conductor" />, children: [{ index: true, element: <p>App conductor</p> }] },
      { path: '/despacho', element: <RutaProtegida rol="despachador" />, children: [{ index: true, element: <p>Tablero</p> }] },
      { path: '/admin', element: <RutaProtegida rol="admin" />, children: [{ index: true, element: <p>Panel admin</p> }] },
      {
        path: '/compartida',
        element: <RutaProtegida rol={['admin', 'despachador']} />,
        children: [{ index: true, element: <p>Compartida</p> }],
      },
    ],
    { initialEntries: [ruta] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('RutaProtegida', () => {
  it('sin sesión redirige al ingreso', async () => {
    useSesion.setState({ usuario: null })
    renderizarEn('/admin')
    expect(await screen.findByText('Ingreso')).toBeInTheDocument()
  })

  it.each([
    ['conductor', '/admin', 'App conductor'],
    ['despachador', '/app', 'Tablero'],
    ['admin', '/despacho', 'Panel admin'],
  ] as const)('%s fuera de su área vuelve a su inicio', async (rol, ruta, texto) => {
    useSesion.setState({ usuario: usuario(rol) })
    renderizarEn(ruta)
    expect(await screen.findByText(texto)).toBeInTheDocument()
  })

  it('acepta varios roles', async () => {
    useSesion.setState({ usuario: usuario('despachador') })
    renderizarEn('/compartida')
    expect(await screen.findByText('Compartida')).toBeInTheDocument()
  })
})
