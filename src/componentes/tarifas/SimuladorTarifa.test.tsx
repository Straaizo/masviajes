import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { db } from '@/datos/db'
import { sembrarSiVacia, tarifasSemilla } from '@/datos/semilla'
import { SimuladorTarifa } from './SimuladorTarifa'

const maipo = tarifasSemilla.filter((t) => t.empresa_id === 'e-maipo')
const planta = tarifasSemilla.filter((t) => t.modelo === 'fija_pasajero')

function renderizar(ui: React.ReactNode) {
  render(<MemoryRouter>{ui}</MemoryRouter>)
}

/** El Pago Móvil se anuncia en la región viva de la tarjeta; aquí se busca la cifra visible. */
const tarjeta = () => screen.getByText('Total del viaje').closest('div.bg-tinta, [class*="bg-tinta"]') as HTMLElement

describe('SimuladorTarifa', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
  })

  it('calcula Pago Móvil y Valor con la tarifa variable y los valores de ejemplo', async () => {
    renderizar(<SimuladorTarifa tarifas={maipo} tarifaInicial="t-maipo-oficina" />)
    // 2.100 + 18,4 × 720 + 32 × 150 + 1.850 + 0 = 21.998 · Valor 20 % = 4.400
    expect(await within(tarjeta()).findAllByText('$21.998')).not.toHaveLength(0)
    expect(within(tarjeta()).getAllByText('$4.400')).not.toHaveLength(0)
  })

  it('recalcula al cambiar los km', async () => {
    const usuario = userEvent.setup()
    renderizar(<SimuladorTarifa tarifas={maipo} tarifaInicial="t-maipo-oficina" />)
    const km = screen.getByLabelText('Km')
    await usuario.clear(km)
    await usuario.type(km, '10')
    // 2.100 + 7.200 + 4.800 + 1.850 = 15.950
    expect(await within(tarjeta()).findAllByText('$15.950')).not.toHaveLength(0)
  })

  it('tarifa fija por pasajero: monto del pasajero + minutos extra', async () => {
    renderizar(<SimuladorTarifa tarifas={planta} />)
    // Ana Castro 19.000 + (58 − 45) × 230 + 1.850 = 23.840
    expect(await within(tarjeta()).findAllByText('$23.840')).not.toHaveLength(0)
  })
})
