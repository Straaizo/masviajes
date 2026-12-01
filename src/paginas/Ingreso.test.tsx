import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/datos/db'
import { sembrarSiVacia } from '@/datos/semilla'
import { useSesion } from '@/stores/sesion'
import { Ingreso } from './Ingreso'

function renderizar() {
  const router = createMemoryRouter(
    [
      { path: '/ingreso', element: <Ingreso /> },
      { path: '/app', element: <p>Inicio conductor</p> },
      { path: '/admin', element: <p>Panel admin</p> },
      { path: '/despacho', element: <p>Tablero despacho</p> },
    ],
    { initialEntries: ['/ingreso'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('Ingreso', () => {
  beforeEach(async () => {
    useSesion.setState({ usuario: null, recordar: false })
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
  })

  it('RUT con dígito verificador inválido muestra error y enfoca el campo', async () => {
    const usuario = userEvent.setup()
    renderizar()
    const identificador = screen.getByLabelText('RUT o correo')
    await usuario.type(identificador, '123456789')
    expect(identificador).toHaveValue('12.345.678-9')
    await usuario.type(screen.getByLabelText('Contraseña'), 'viajes123')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByText('Revisa el RUT o el correo. Ejemplo: 12.345.678-5')).toBeInTheDocument()
    expect(identificador).toHaveAttribute('aria-invalid', 'true')
    expect(identificador).toHaveFocus()
    expect(useSesion.getState().usuario).toBeNull()
  })

  it('campos vacíos muestran los mensajes de validación', async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByText('Ingresa tu RUT o correo')).toBeInTheDocument()
    expect(screen.getByText('Ingresa tu contraseña')).toBeInTheDocument()
  })

  it('conductor demo ingresa con correo y llega a /app', async () => {
    const usuario = userEvent.setup()
    const router = renderizar()
    await usuario.type(screen.getByLabelText('RUT o correo'), 'conductor@demo.cl')
    await usuario.type(screen.getByLabelText('Contraseña'), 'viajes123')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByText('Inicio conductor')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/app')
    expect(useSesion.getState().usuario?.rol).toBe('conductor')
  })

  it('conductor demo ingresa con RUT', async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.type(screen.getByLabelText('RUT o correo'), '156789011')
    await usuario.type(screen.getByLabelText('Contraseña'), 'viajes123')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByText('Inicio conductor')).toBeInTheDocument()
  })

  it('administradora demo llega a /admin', async () => {
    const usuario = userEvent.setup()
    const router = renderizar()
    await usuario.type(screen.getByLabelText('RUT o correo'), 'admin@demo.cl')
    await usuario.type(screen.getByLabelText('Contraseña'), 'viajes123')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByText('Panel admin')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
  })

  it('despachador demo llega a /despacho', async () => {
    const usuario = userEvent.setup()
    const router = renderizar()
    await usuario.type(screen.getByLabelText('RUT o correo'), 'despacho@demo.cl')
    await usuario.type(screen.getByLabelText('Contraseña'), 'viajes123')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByText('Tablero despacho')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/despacho')
  })

  it('cuenta desactivada no puede ingresar', async () => {
    await db.usuarios.update('u-conductor2', { activo: false })
    const usuario = userEvent.setup()
    renderizar()
    await usuario.type(screen.getByLabelText('RUT o correo'), 'conductor2@demo.cl')
    await usuario.type(screen.getByLabelText('Contraseña'), 'viajes123')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(useSesion.getState().usuario).toBeNull()
  })

  it('contraseña incorrecta muestra aviso sin indicar qué dato falló', async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.type(screen.getByLabelText('RUT o correo'), 'conductor@demo.cl')
    await usuario.type(screen.getByLabelText('Contraseña'), 'otra-clave')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El RUT/correo o la contraseña no coinciden.')
  })

  it('con sesión activa redirige según el rol', async () => {
    useSesion.setState({ usuario: (await db.usuarios.get('u-admin')) ?? null })
    renderizar()
    expect(await screen.findByText('Panel admin')).toBeInTheDocument()
  })

  it('"¿Olvidaste tu contraseña?" abre la ayuda en un modal', async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.click(screen.getByRole('button', { name: '¿Olvidaste tu contraseña?' }))
    expect(screen.getByRole('dialog', { name: '¿Olvidaste tu contraseña?' })).toHaveTextContent('administrador')
  })
})
