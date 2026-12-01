import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/datos/db'
import { IDS_DEMO, sembrarSiVacia, usuariosSemilla } from '@/datos/semilla'
import { formatearCLP } from '@/lib/formato'
import { useSesion } from '@/stores/sesion'
import { NuevoPago } from './NuevoPago'

const conductor = usuariosSemilla.find((u) => u.id === IDS_DEMO.conductor)!

describe('NuevoPago', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
    useSesion.setState({ usuario: conductor })
  })

  it('asocia los viajes elegidos al pago y quedan pagados', async () => {
    const pendientes = (await db.viajes.where('conductor_id').equals(IDS_DEMO.conductor).toArray())
      .filter((v) => v.estado === 'completado' && v.estado_pago === 'pendiente')
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
    expect(pendientes.length).toBeGreaterThanOrEqual(2)
    const [a, b] = pendientes as [(typeof pendientes)[number], (typeof pendientes)[number]]
    const monto = (a.pago_movil ?? 0) + (b.pago_movil ?? 0)

    const usuario = userEvent.setup()
    const router = createMemoryRouter(
      [
        { path: '/app/pagos/nuevo', element: <NuevoPago /> },
        { path: '/app/pagos', element: <p>Lista de pagos</p> },
      ],
      { initialEntries: [`/app/pagos/nuevo?viaje=${a.id}`] },
    )
    render(<RouterProvider router={router} />)
    await screen.findByRole('form', { name: 'Subir comprobante' })

    // El monto parte con el del viaje elegido; se reemplaza por el total del pago
    await usuario.clear(screen.getByRole('textbox', { name: 'Monto' }))
    await usuario.type(screen.getByRole('textbox', { name: 'Monto' }), String(monto))
    await usuario.type(screen.getByRole('textbox', { name: /Quién te pagó/ }), 'Banco Demo')
    expect(screen.getByRole('checkbox', { name: new RegExp(a.codigo) })).toBeChecked()
    await usuario.click(screen.getByRole('checkbox', { name: new RegExp(b.codigo) }))
    expect(screen.getByText('Cuadra')).toBeInTheDocument()
    expect(screen.getByText('Cuadra').closest('[aria-live]')).toHaveTextContent(`Seleccionado ${formatearCLP(monto)} de ${formatearCLP(monto)}`)
    expect(screen.getAllByText(formatearCLP(monto)).length).toBeGreaterThan(0)

    await usuario.click(screen.getByRole('button', { name: 'Guardar pago' }))
    expect(await screen.findByText('Lista de pagos', {}, { timeout: 5000 })).toBeInTheDocument()

    const [va, vb] = await db.viajes.bulkGet([a.id, b.id])
    expect(va?.estado_pago).toBe('pagado')
    expect(vb?.estado_pago).toBe('pagado')
    const pago = (await db.pagos.where('viaje_ids').equals(a.id).toArray())[0]
    expect(pago).toMatchObject({ monto, origen: 'Banco Demo', registrado_por: IDS_DEMO.conductor })
    expect(pago?.viaje_ids.sort()).toEqual([a.id, b.id].sort())
  }, 20_000)
})
