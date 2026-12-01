import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/datos/db'
import { IDS_DEMO, sembrarSiVacia } from '@/datos/semilla'
import { hoyIso } from '@/lib/periodo'
import { useSesion } from '@/stores/sesion'
import { Hoy } from './Hoy'

function renderizar() {
  const router = createMemoryRouter(
    [
      { path: '/app', element: <Hoy /> },
      { path: '/app/viajes/:id/en-curso', element: <p>Pantalla en curso</p> },
    ],
    { initialEntries: ['/app'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('Hoy (conductor)', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
    const conductor = await db.usuarios.get(IDS_DEMO.conductor)
    useSesion.setState({ usuario: conductor ?? null, recordar: false })
  })

  it('muestra el próximo viaje con pasajero y acciones', async () => {
    renderizar()
    const seccion = await screen.findByRole('region', { name: 'Próximo viaje' })
    const viajes = (await db.viajes.where('[conductor_id+estado]').equals([IDS_DEMO.conductor, 'programado']).toArray())
      .filter((v) => v.fecha === hoyIso())
      .sort((a, b) => (a.fecha + (a.hora_programada ?? '')).localeCompare(b.fecha + (b.hora_programada ?? '')))
    const proximo = viajes[0]!
    expect(within(seccion).getByText(proximo.hora_programada!)).toBeInTheDocument()
    expect(within(seccion).getByText(proximo.nombre_pasajero)).toBeInTheDocument()
    expect(within(seccion).getByRole('button', { name: 'Iniciar viaje' })).toBeEnabled()
    expect(screen.getByRole('heading', { name: /Hola, Luis/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Viajes de hoy \(\d+\)/ })).toBeInTheDocument()
  })

  it('iniciar viaje lo deja en curso y navega a la pantalla del viaje', async () => {
    const usuario = userEvent.setup()
    const router = renderizar()
    const seccion = await screen.findByRole('region', { name: 'Próximo viaje' })
    await usuario.click(within(seccion).getByRole('button', { name: 'Iniciar viaje' }))
    // Pide confirmación antes de echar a correr el reloj
    expect((await db.viajes.toArray()).filter((v) => v.estado === 'en_curso')).toHaveLength(0)
    await usuario.click(await screen.findByRole('button', { name: 'Sí, empezar' }))

    expect(await screen.findByText('Pantalla en curso')).toBeInTheDocument()
    const id = router.state.location.pathname.split('/')[3]!
    const viaje = await db.viajes.get(id)
    expect(viaje?.estado).toBe('en_curso')
    expect(viaje?.inicio_at).not.toBeNull()
  })
})
