import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/datos/db'
import { crearViaje, iniciarViaje } from '@/datos/repositorio'
import { IDS_DEMO, sembrarSiVacia } from '@/datos/semilla'
import { hoyIso } from '@/lib/periodo'
import { useSesion } from '@/stores/sesion'
import { CompletarViaje } from './CompletarViaje'
import { ViajeEnCurso } from './ViajeEnCurso'

describe('Viaje en curso → Terminar → Completar viaje', () => {
  let viajeId = ''

  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
    const conductor = await db.usuarios.get(IDS_DEMO.conductor)
    useSesion.setState({ usuario: conductor ?? null, recordar: false })
    // Libera al conductor de un posible viaje en curso de la semilla
    await db.viajes.where('[conductor_id+estado]').equals([IDS_DEMO.conductor, 'en_curso']).modify({ estado: 'cancelado' })
    const viaje = await crearViaje(
      {
        fecha: hoyIso(),
        hora_programada: '10:30',
        conductor_id: IDS_DEMO.conductor,
        vehiculo_id: IDS_DEMO.vehiculoPrincipal,
        empresa_id: IDS_DEMO.empresaMaipo,
        tarifa_id: 't-maipo-oficina',
        nombre_pasajero: 'Pasajero Prueba',
        telefono_pasajero: '+56 9 1234 5699',
        pasajeros: 1,
        origen: 'Av. Apoquindo 4500, Las Condes',
        destino: 'Aeropuerto AMB, Pudahuel',
      },
      IDS_DEMO.despachador,
    )
    await iniciarViaje(viaje.id, new Date(Date.now() - 32 * 60_000))
    viajeId = viaje.id
  })

  it('termina, completa con efectivo y el viaje queda completado y pagado', async () => {
    const usuario = userEvent.setup()
    const router = createMemoryRouter(
      [
        { path: '/app', element: <p>Inicio conductor</p> },
        { path: '/app/viajes/:id', element: <p>Detalle</p> },
        { path: '/app/viajes/:id/en-curso', element: <ViajeEnCurso /> },
        { path: '/app/viajes/:id/completar', element: <CompletarViaje /> },
      ],
      { initialEntries: [`/app/viajes/${viajeId}/en-curso`] },
    )
    render(<RouterProvider router={router} />)

    expect(await screen.findByRole('timer')).toBeInTheDocument()
    const [terminar] = await screen.findAllByRole('button', { name: 'Terminar viaje' })
    await usuario.click(terminar!)
    await usuario.click(await screen.findByRole('button', { name: 'Sí, terminar viaje' }))

    expect(await screen.findByRole('heading', { name: 'Completar viaje' })).toBeInTheDocument()
    expect((await db.viajes.get(viajeId))?.fin_at).not.toBeNull()

    await usuario.type(await screen.findByLabelText('Kilómetros'), '18,4')
    await usuario.click(screen.getByRole('radio', { name: 'Efectivo' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar viaje' }))

    expect(await screen.findByText('Inicio conductor')).toBeInTheDocument()
    const guardado = await db.viajes.get(viajeId)
    expect(guardado?.estado).toBe('completado')
    expect(guardado?.estado_pago).toBe('pagado')
    expect(guardado?.km).toBe(18.4)
    expect(guardado?.pago_movil).toBeGreaterThan(0)
  })
})
