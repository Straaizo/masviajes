import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { db } from '@/datos/db'
import { crearTarifa, type DatosTarifa } from '@/datos/repositorio'
import { empresasSemilla, IDS_DEMO, sembrarSiVacia } from '@/datos/semilla'
import { EditorTarifa } from './EditorTarifa'

const empresa = empresasSemilla.find((e) => e.id === IDS_DEMO.empresaNorte)!

function renderizar(alGuardar: (d: DatosTarifa) => Promise<void>) {
  render(
    <MemoryRouter>
      <EditorTarifa empresa={empresa} otrasTarifas={[]} alGuardar={alGuardar} alCancelar={() => {}} />
    </MemoryRouter>,
  )
}

describe('EditorTarifa', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
  })

  it('crea una tarifa fija por pasajero con su lista de pasajeros', async () => {
    const usuario = userEvent.setup()
    const alGuardar = vi.fn(async (d: DatosTarifa) => {
      await crearTarifa(d)
    })
    renderizar(alGuardar)

    await usuario.type(screen.getByLabelText('Nombre de la tarifa'), 'Turno noche')
    await usuario.click(screen.getByRole('radio', { name: 'Fija por pasajero' }))
    await usuario.click(screen.getByRole('button', { name: 'Agregar pasajero' }))
    await usuario.type(screen.getByLabelText('Nombre del pasajero 1'), 'Pasajero Uno')
    await usuario.type(screen.getByLabelText('Monto del pasajero 1'), '18500')
    await usuario.click(screen.getByRole('button', { name: 'Agregar pasajero' }))
    await usuario.type(screen.getByLabelText('Nombre del pasajero 2'), 'Pasajero Dos')
    await usuario.type(screen.getByLabelText('Monto del pasajero 2'), '21000')
    await usuario.click(screen.getByRole('button', { name: 'Guardar tarifa' }))

    await waitFor(() => expect(alGuardar).toHaveBeenCalledTimes(1))
    expect(alGuardar.mock.calls[0]?.[0]).toMatchObject({
      empresa_id: IDS_DEMO.empresaNorte,
      nombre: 'Turno noche',
      modelo: 'fija_pasajero',
      minutos_incluidos: 45,
      costo_minuto_extra: 230,
      activa: true,
      pasajeros: [
        { nombre_pasajero: 'Pasajero Uno', monto: 18500 },
        { nombre_pasajero: 'Pasajero Dos', monto: 21000 },
      ],
    })
    const guardada = (await db.tarifas.toArray()).find((t) => t.nombre === 'Turno noche')
    expect(guardada?.modelo).toBe('fija_pasajero')
  })

  it('no guarda una tarifa fija sin pasajeros ni con pasajeros repetidos', async () => {
    const usuario = userEvent.setup()
    const alGuardar = vi.fn(async () => {})
    renderizar(alGuardar)

    await usuario.type(screen.getByLabelText('Nombre de la tarifa'), 'Turno día')
    await usuario.click(screen.getByRole('radio', { name: 'Fija por pasajero' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar tarifa' }))
    expect(await screen.findByText('Agrega al menos un pasajero')).toBeInTheDocument()

    for (const i of [1, 2]) {
      await usuario.click(screen.getByRole('button', { name: 'Agregar pasajero' }))
      await usuario.type(screen.getByLabelText(`Nombre del pasajero ${i}`), 'Ana Soto')
      await usuario.type(screen.getByLabelText(`Monto del pasajero ${i}`), '15000')
    }
    await usuario.click(screen.getByRole('button', { name: 'Guardar tarifa' }))
    expect(await screen.findByText('Este pasajero ya está en la lista')).toBeInTheDocument()
    expect(alGuardar).not.toHaveBeenCalled()
  })
})
