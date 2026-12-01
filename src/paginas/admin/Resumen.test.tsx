import { render, renderHook, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { useResumenMes, type ResumenMes } from '@/datos/consultas'
import { db } from '@/datos/db'
import { IDS_DEMO, sembrarSiVacia } from '@/datos/semilla'
import { formatearCLP } from '@/lib/formato'
import { periodoActual } from '@/lib/periodo'
import { useSesion } from '@/stores/sesion'
import { Resumen } from './Resumen'

async function resumenEsperado(periodo: string): Promise<ResumenMes> {
  const { result } = renderHook(() => useResumenMes(periodo))
  await waitFor(() => expect(result.current).toBeDefined())
  return result.current!
}

/** Cifra principal de la tarjeta KPI con esa etiqueta. */
function cifraKpi(etiqueta: string): string {
  // Usa la primera coincidencia: la tarjeta KPI va antes que la barra cobrado / por cobrar
  const tarjeta = screen.getAllByText(etiqueta)[0]!.closest('a, div.rounded-tarjeta') as HTMLElement
  return tarjeta.querySelector('.cifras')?.textContent ?? ''
}

describe('Resumen del mes', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
    useSesion.setState({ usuario: (await db.usuarios.get(IDS_DEMO.admin)) ?? null, recordar: false })
  })

  it('los KPI coinciden con useResumenMes', async () => {
    const periodo = periodoActual()
    const esperado = await resumenEsperado(periodo)
    expect(esperado.total_servicios).toBeGreaterThan(0)

    const router = createMemoryRouter([{ path: '/admin', element: <Resumen /> }], { initialEntries: ['/admin'] })
    render(<RouterProvider router={router} />)

    await waitFor(() => expect(cifraKpi('Total servicios')).toBe(formatearCLP(esperado.total_servicios)))
    expect(cifraKpi('Comisión empresa')).toBe(formatearCLP(esperado.comision_empresa))
    expect(cifraKpi('Pago conductores')).toBe(formatearCLP(esperado.pago_conductores))
    expect(cifraKpi('Combustible')).toBe(formatearCLP(esperado.combustible))
    expect(cifraKpi('Por cobrar')).toBe(formatearCLP(esperado.por_cobrar))
    expect(screen.getByText(`${esperado.cantidad_viajes} viajes`)).toBeInTheDocument()

    // Barra cobrado vs pendiente con los mismos montos
    expect(
      screen.getByRole('img', { name: new RegExp(`Cobrado ${formatearCLP(esperado.cobrado).replace('$', '\\$')}`) }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Alertas/ })).toBeInTheDocument()
  })

  it('un mes sin movimientos muestra el estado vacío', async () => {
    const router = createMemoryRouter([{ path: '/admin', element: <Resumen /> }], { initialEntries: ['/admin?mes=2025-01'] })
    render(<RouterProvider router={router} />)
    expect(await screen.findByText('Sin movimientos en enero 2025')).toBeInTheDocument()
  })
})
