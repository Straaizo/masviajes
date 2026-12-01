import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/datos/db'
import { IDS_DEMO, sembrarSiVacia, usuariosSemilla } from '@/datos/semilla'
import { useSesion } from '@/stores/sesion'
import { NuevaCarga } from './NuevaCarga'

const conductor = usuariosSemilla.find((u) => u.id === IDS_DEMO.conductor)!

function renderizar() {
  const router = createMemoryRouter(
    [
      { path: '/app/combustible/nueva', element: <NuevaCarga /> },
      { path: '/app/combustible', element: <p>Lista de cargas</p> },
    ],
    { initialEntries: ['/app/combustible/nueva'] },
  )
  const r = render(<RouterProvider router={router} />)
  return { router, ...r }
}

const foto = (nombre: string) => new File(['contenido'], nombre, { type: 'image/png' })

async function llenarEsencial(usuario: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('form', { name: 'Registrar carga' })
  await usuario.type(screen.getByRole('textbox', { name: 'Monto total' }), '60000')
  await usuario.type(screen.getAllByRole('textbox', { name: 'Litros' })[0]!, '48,0')
  await usuario.type(screen.getByRole('textbox', { name: /Estación/ }), 'Copec Prueba')
}

async function cargasNuevas() {
  return (await db.cargas.where('conductor_id').equals(IDS_DEMO.conductor).toArray()).filter((c) => c.estacion === 'Copec Prueba')
}

describe('NuevaCarga', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
    useSesion.setState({ usuario: conductor })
  })

  it('guarda la carga con los 2 documentos (autocompleta montos de la boleta)', async () => {
    const usuario = userEvent.setup()
    const { container } = renderizar()
    await llenarEsencial(usuario)
    const [entradaComprobante, entradaBoleta] = container.querySelectorAll<HTMLInputElement>('input[type=file]')
    await usuario.upload(entradaComprobante!, foto('comprobante.png'))
    await usuario.type(screen.getByRole('textbox', { name: 'N.º de operación' }), '0045821')
    await usuario.upload(entradaBoleta!, foto('boleta.png'))
    await usuario.type(screen.getByRole('textbox', { name: 'RUT de la bencinera' }), '76.123.456-0')

    // Copiados desde "Monto total": total 60.000 → neto 50.420 + IVA 9.580
    expect(screen.getByRole('textbox', { name: 'Total de la boleta' })).toHaveValue('60.000')
    expect(screen.getByRole('textbox', { name: 'Neto' })).toHaveValue('50.420')
    expect(screen.getByText('Neto + IVA = total')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Guardar carga' }))
    expect(await screen.findByText('Lista de cargas')).toBeInTheDocument()
    const [carga] = await cargasNuevas()
    expect(carga).toMatchObject({ monto: 60000, litros: 48 })
    expect(carga?.comprobante).toMatchObject({ monto: 60000, numero_operacion: '0045821' })
    expect(carga?.comprobante?.foto_local).toBeTruthy()
    expect(carga?.boleta).toMatchObject({ neto: 50420, iva: 9580, total: 60000, rut_emisor: '76.123.456-0' })
    expect(carga?.boleta?.foto_local).toBeTruthy()
  })

  it('guarda con la boleta faltante y avisa que quedará pendiente', async () => {
    const usuario = userEvent.setup()
    const { container } = renderizar()
    await llenarEsencial(usuario)
    await usuario.upload(container.querySelector<HTMLInputElement>('input[type=file]')!, foto('comprobante.png'))
    expect(screen.getByText(/Puedes guardar sin la boleta/)).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Guardar carga' }))
    expect(await screen.findByText('Lista de cargas')).toBeInTheDocument()
    const [carga] = await cargasNuevas()
    expect(carga?.comprobante).not.toBeNull()
    expect(carga?.boleta).toBeNull()
  })

  it('no guarda si neto + IVA no suma el total de la boleta', async () => {
    const usuario = userEvent.setup()
    renderizar()
    await llenarEsencial(usuario)
    await usuario.type(screen.getByRole('textbox', { name: 'RUT de la bencinera' }), '76.123.456-0')
    const iva = screen.getByRole('textbox', { name: 'IVA' })
    await usuario.clear(iva)
    await usuario.type(iva, '9570')
    await usuario.click(screen.getByRole('button', { name: 'Guardar carga' }))

    expect(await screen.findByText('Neto + IVA ($59.990) no suma el total ($60.000)')).toBeInTheDocument()
    expect(screen.queryByText('Neto + IVA = total')).not.toBeInTheDocument()
    await waitFor(async () => expect(await cargasNuevas()).toHaveLength(0))
  })
})
