import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/datos/db'
import { IDS_DEMO, sembrarSiVacia } from '@/datos/semilla'
import { desplazarFechaIso, hoyIso } from '@/lib/periodo'
import { useSesion } from '@/stores/sesion'
import { FormularioViaje } from './FormularioViaje'
import { Tablero } from './Tablero'

function renderizar(ruta: string) {
  const router = createMemoryRouter(
    [
      { path: '/despacho', element: <Tablero /> },
      { path: '/despacho/nuevo', element: <FormularioViaje /> },
      { path: '/despacho/viaje/:id', element: <p>Detalle</p> },
    ],
    { initialEntries: [ruta] },
  )
  render(<RouterProvider router={router} />)
  return router
}

async function elegir(usuario: ReturnType<typeof userEvent.setup>, campo: string, opcion: RegExp) {
  await usuario.click(screen.getByRole('combobox', { name: campo }))
  const lista = await screen.findByRole('listbox', { name: campo })
  await usuario.click(within(lista).getByRole('option', { name: opcion }))
}

describe('FormularioViaje', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
    const despachador = await db.usuarios.get(IDS_DEMO.despachador)
    useSesion.setState({ usuario: despachador ?? null, recordar: false })
  })

  it('crea un viaje programado y aparece en el tablero', async () => {
    const usuario = userEvent.setup()
    const router = renderizar('/despacho/nuevo')

    fireEvent.change(await screen.findByLabelText('Hora'), { target: { value: '23:50' } })
    await usuario.type(screen.getByRole('combobox', { name: 'Nombre del pasajero' }), 'Pasajera de Prueba')
    await usuario.type(screen.getByLabelText(/Teléfono/), '+56 9 1234 5699')
    await usuario.type(screen.getByLabelText('Origen'), 'Av. Apoquindo 4500, Las Condes')
    await usuario.type(screen.getByLabelText('Destino'), 'Aeropuerto, Pudahuel')
    await elegir(usuario, 'Empresa', /Agroindustrial del Maipo/)
    await elegir(usuario, 'Conductor', /Luis Herrera/)
    expect(screen.getByRole('combobox', { name: 'Vehículo' })).toHaveTextContent('KTRL·21')

    await usuario.click(screen.getByRole('button', { name: 'Crear viaje' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/despacho'))
    expect(await screen.findByRole('link', { name: 'Pasajera de Prueba' })).toBeInTheDocument()
    const creado = (await db.viajes.toArray()).find((v) => v.nombre_pasajero === 'Pasajera de Prueba')
    expect(creado).toMatchObject({
      estado: 'programado',
      fecha: hoyIso(),
      hora_programada: '23:50',
      conductor_id: IDS_DEMO.conductor,
      vehiculo_id: IDS_DEMO.vehiculoPrincipal,
      empresa_id: IDS_DEMO.empresaMaipo,
      despachador_id: IDS_DEMO.despachador,
    })
    expect(creado?.tarifa_id).not.toBeNull()
  }, 20_000)

  it('valida los campos obligatorios', async () => {
    const usuario = userEvent.setup()
    renderizar('/despacho/nuevo')
    await usuario.click(await screen.findByRole('button', { name: 'Crear viaje' }))
    expect(await screen.findByText('Ingresa el nombre del pasajero')).toBeInTheDocument()
    expect(screen.getByText('Elige la empresa')).toBeInTheDocument()
    expect(screen.getByText(/Revisa los \d+ campos marcados/)).toBeInTheDocument()
  })

  it('duplica un viaje para mañana con los mismos datos', async () => {
    const usuario = userEvent.setup()
    const original = (await db.viajes.toArray()).find((v) => v.origen_registro === 'despacho' && v.hora_programada)
    if (!original) throw new Error('La semilla no tiene viajes de despacho')
    const manana = desplazarFechaIso(hoyIso(), 1)
    const router = renderizar(`/despacho/nuevo?duplicar=${original.id}`)

    expect(await screen.findByRole('heading', { name: 'Duplicar viaje' })).toBeInTheDocument()
    expect(await screen.findByRole('combobox', { name: 'Nombre del pasajero' })).toHaveValue(original.nombre_pasajero)
    expect(screen.getByLabelText('Fecha')).toHaveValue(manana)

    const antes = await db.viajes.count()
    await usuario.click(screen.getByRole('button', { name: 'Crear viaje' }))
    await waitFor(() => expect(router.state.location.search).toBe(`?fecha=${manana}`))
    expect(await db.viajes.count()).toBe(antes + 1)
    const copia = (await db.viajes.where('fecha').equals(manana).toArray()).find(
      (v) => v.id !== original.id && v.nombre_pasajero === original.nombre_pasajero && v.origen === original.origen,
    )
    expect(copia).toMatchObject({ estado: 'programado', destino: original.destino, conductor_id: original.conductor_id })
  })
})
