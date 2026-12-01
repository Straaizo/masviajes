import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/datos/db'
import { IDS_DEMO, sembrarSiVacia } from '@/datos/semilla'
import { nombrePeriodo, periodoActual } from '@/lib/periodo'
import { useSesion } from '@/stores/sesion'
import { Viajes } from './Viajes'

function renderizar() {
  const router = createMemoryRouter([{ path: '/admin/viajes', element: <Viajes /> }], { initialEntries: ['/admin/viajes'] })
  render(<RouterProvider router={router} />)
  return router
}

describe('Viajes (admin)', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
    const admin = await db.usuarios.get(IDS_DEMO.admin)
    useSesion.setState({ usuario: admin ?? null, recordar: false })
  })

  it('filtra por estado con los chips y por búsqueda', async () => {
    const usuario = userEvent.setup()
    const router = renderizar()
    const lista = await screen.findByRole('list', { name: `Viajes de ${nombrePeriodo(periodoActual())}` })
    const total = within(lista).getAllByRole('listitem').length
    expect(total).toBeGreaterThan(1)

    await usuario.click(screen.getByRole('radio', { name: /^Programados \d+/ }))
    expect(router.state.location.search).toContain('estado=programado')
    const programados = within(await screen.findByRole('list', { name: `Viajes de ${nombrePeriodo(periodoActual())}` })).getAllByRole('listitem')
    for (const fila of programados) expect(within(fila).getByText('Programado')).toBeInTheDocument()

    const periodo = periodoActual()
    const unViaje = (await db.viajes.where('fecha').startsWith(periodo).toArray()).find((v) => v.estado === 'programado')!
    await usuario.type(screen.getByRole('searchbox', { name: 'Buscar viajes' }), unViaje.codigo)
    // La búsqueda se aplica tras una pausa al escribir
    await waitFor(() =>
      expect(within(screen.getByRole('list', { name: `Viajes de ${nombrePeriodo(periodoActual())}` })).getAllByRole('listitem')).toHaveLength(1),
    )
  })
})
