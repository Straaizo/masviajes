import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/datos/db'
import { completarViaje, crearViaje, ErrorNegocio, registrarViajeSinDespacho } from '@/datos/repositorio'
import { CONFIGURACION_DEFECTO, IDS_DEMO, sembrarSiVacia, tarifasSemilla, usuariosSemilla } from '@/datos/semilla'
import { hoyIso } from '@/lib/periodo'
import { calcularCobroViaje } from '@/lib/tarifas'
import { useSesion } from '@/stores/sesion'
import type { TarifaVariable, Viaje } from '@/tipos/modelo'
import { FormularioCompletarViaje } from './FormularioCompletarViaje'

// Por defecto la ruta nunca llega (las pruebas escriben los km a mano); una prueba la resuelve
const calcularRuta = vi.hoisted(() => vi.fn((): Promise<unknown> => new Promise(() => {})))
vi.mock('@/datos/mapas', async (original) => ({ ...(await original<typeof import('@/datos/mapas')>()), calcularRuta }))

const tarifa = tarifasSemilla.find((t) => t.id === 't-maipo-oficina') as TarifaVariable
const conductor = usuariosSemilla.find((u) => u.id === IDS_DEMO.conductor)!

async function nuevoViaje(): Promise<Viaje> {
  return crearViaje(
    {
      fecha: hoyIso(),
      hora_programada: '10:00',
      conductor_id: IDS_DEMO.conductor,
      vehiculo_id: IDS_DEMO.vehiculoPrincipal,
      empresa_id: IDS_DEMO.empresaMaipo,
      tarifa_id: tarifa.id,
      nombre_pasajero: 'Pasajero Prueba',
      telefono_pasajero: '912345699',
      pasajeros: 1,
      origen: 'Av. Apoquindo 4500, Las Condes',
      destino: 'Aeropuerto AMB, Pudahuel',
    },
    IDS_DEMO.despachador,
  )
}

function ponerHoras(inicio: string, termino: string) {
  fireEvent.change(screen.getByLabelText('Hora inicio'), { target: { value: inicio } })
  fireEvent.change(screen.getByLabelText('Hora término'), { target: { value: termino } })
}

describe('FormularioCompletarViaje', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
    useSesion.setState({ usuario: conductor })
    calcularRuta.mockImplementation(() => new Promise(() => {}))
  })

  it('completar: precarga los km con la ruta estimada y avisa si se corrigen', async () => {
    const usuario = userEvent.setup()
    calcularRuta.mockResolvedValue({ km: 24.6, minutos: 31, fuente: 'google' })
    const viaje = await nuevoViaje()
    const alGuardar = vi.fn(async (datos: Parameters<typeof completarViaje>[1]) => {
      await completarViaje(viaje.id, datos)
    })
    render(<FormularioCompletarViaje modo="completar" viaje={viaje} alGuardar={alGuardar} />)
    await screen.findByRole('form', { name: 'Completar viaje' })

    const km = screen.getByRole('textbox', { name: 'Kilómetros' })
    await waitFor(() => expect(km).toHaveValue('24,6'), { timeout: 3000 })
    expect(screen.getByText(/Según Google Maps/)).toBeInTheDocument()
    expect(km).toHaveAccessibleDescription(/Precargado con la ruta estimada/)

    await usuario.clear(km)
    await usuario.type(km, '27')
    expect(km).toHaveAccessibleDescription(/Corregido a mano: la ruta estimada es de 24,6 km/)

    ponerHoras('10:00', '10:32')
    await usuario.click(screen.getByRole('radio', { name: 'Efectivo' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar viaje' }))
    await waitFor(async () => {
      expect(await db.viajes.get(viaje.id)).toMatchObject({ estado: 'completado', km: 27, km_estimado: 24.6, minutos_estimados: 31, fuente_ruta: 'google' })
    })
  })

  it('completar: calcula en vivo con la tarifa variable y guarda con el repositorio', async () => {
    const usuario = userEvent.setup()
    const viaje = await nuevoViaje()
    const alGuardar = vi.fn(async (datos: Parameters<typeof completarViaje>[1]) => {
      await completarViaje(viaje.id, datos)
    })
    render(<FormularioCompletarViaje modo="completar" viaje={viaje} alGuardar={alGuardar} />)
    await screen.findByRole('form', { name: 'Completar viaje' })

    ponerHoras('10:00', '10:32')
    expect(screen.getByText('32 min')).toBeInTheDocument()
    await usuario.type(screen.getByRole('textbox', { name: 'Kilómetros' }), '18,4')
    await usuario.type(screen.getByRole('textbox', { name: /Peaje/ }), '1850')

    const esperado = calcularCobroViaje({ tarifa, config: CONFIGURACION_DEFECTO, km: 18.4, minutos: 32, peaje: 1850, estacionamiento: 0 })
    const tarjeta = screen.getByRole('region', { name: 'Cálculo del viaje' })
    expect(esperado).toMatchObject({ pago_movil: 21998, valor: 4400 })
    expect(within(tarjeta).getByText('$21.998')).toBeInTheDocument()
    expect(within(tarjeta).getByText('$4.400')).toBeInTheDocument()

    await usuario.click(screen.getByRole('radio', { name: 'Transferencia' }))
    expect(screen.getByText('Quedará pendiente hasta que se registre el pago.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Comentario de pago/ })).toHaveValue('Traslado Las Condes a Pudahuel')
    await usuario.click(screen.getByRole('button', { name: 'Guardar viaje' }))

    await waitFor(() => expect(alGuardar).toHaveBeenCalledTimes(1))
    expect(alGuardar.mock.calls[0]![0]).toMatchObject({
      hora_inicio: '10:00',
      hora_termino: '10:32',
      km: 18.4,
      peaje: 1850,
      estacionamiento: 0,
      empresa_id: IDS_DEMO.empresaMaipo,
      tarifa_id: tarifa.id,
      medio_pago: 'transferencia',
      pago_movil_manual: null,
      valor_manual: null,
    })
    await waitFor(async () => {
      expect(await db.viajes.get(viaje.id)).toMatchObject({
        estado: 'completado',
        pago_movil: 21998,
        valor: 4400,
        km: 18.4,
        medio_pago: 'transferencia',
        estado_pago: 'pendiente',
        comentario: 'Traslado Las Condes a Pudahuel',
      })
    })
  })

  it('al enviar con errores enfoca el primer campo y resume la cantidad', async () => {
    const usuario = userEvent.setup()
    const viaje = await nuevoViaje()
    const alGuardar = vi.fn(async () => {})
    render(<FormularioCompletarViaje modo="completar" viaje={viaje} alGuardar={alGuardar} />)
    await screen.findByRole('form', { name: 'Completar viaje' })
    ponerHoras('10:00', '10:32')
    await usuario.click(screen.getByRole('button', { name: 'Guardar viaje' }))

    const km = screen.getByRole('textbox', { name: 'Kilómetros' })
    await waitFor(() => expect(km).toHaveFocus())
    expect(km).toHaveAccessibleDescription('Ingresa los kilómetros')
    expect(screen.getAllByText('Revisa el campo marcado').length).toBeGreaterThan(0)
    // El medio de pago viene sugerido según la empresa (Pendiente para empresas con contrato)
    expect(screen.queryByText('Elige el medio de pago')).not.toBeInTheDocument()
    expect(alGuardar).not.toHaveBeenCalled()
  })

  it('muestra el mensaje de un ErrorNegocio en un Aviso y conserva los datos', async () => {
    const usuario = userEvent.setup()
    const viaje = await nuevoViaje()
    const alGuardar = vi.fn(async () => {
      throw new ErrorNegocio('La liquidación de noviembre está cerrada')
    })
    render(<FormularioCompletarViaje modo="completar" viaje={viaje} alGuardar={alGuardar} />)
    await screen.findByRole('form', { name: 'Completar viaje' })
    ponerHoras('10:00', '10:32')
    await usuario.type(screen.getByRole('textbox', { name: 'Kilómetros' }), '12')
    await usuario.click(screen.getByRole('radio', { name: 'Efectivo' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar viaje' }))

    expect((await screen.findAllByRole('alert')).some((a) => a.textContent?.includes('La liquidación de noviembre está cerrada'))).toBe(true)
    expect(screen.getByRole('textbox', { name: 'Kilómetros' })).toHaveValue('12')
  })

  it('sin despacho: registra el viaje del conductor de la sesión con cobro manual para particular', async () => {
    const usuario = userEvent.setup()
    const alGuardar = vi.fn(async (datos: Parameters<typeof registrarViajeSinDespacho>[0]) => {
      await registrarViajeSinDespacho(datos)
    })
    render(<FormularioCompletarViaje modo="sin_despacho" alGuardar={alGuardar} />)
    await screen.findByRole('form', { name: 'Registrar viaje' })

    await usuario.type(screen.getByRole('textbox', { name: 'Nombre del pasajero' }), 'Cliente Calle')
    await usuario.type(screen.getByRole('combobox', { name: 'Origen' }), 'Los Leones 1200, Ñuñoa')
    await usuario.type(screen.getByRole('combobox', { name: 'Destino' }), 'Av. Kennedy 9000, Vitacura')
    ponerHoras('08:10', '08:40')
    await usuario.type(screen.getByRole('textbox', { name: 'Kilómetros' }), '9,5')

    await usuario.click(screen.getByRole('combobox', { name: 'Empresa' }))
    await usuario.click(await screen.findByRole('option', { name: 'Particular' }))
    const pagoMovil = await screen.findByRole('textbox', { name: 'Monto cobrado al cliente' })
    await usuario.type(pagoMovil, '12000')
    expect(within(screen.getByRole('region', { name: 'Cálculo del viaje' })).getByText('$2.400')).toBeInTheDocument()
    await usuario.click(screen.getByRole('radio', { name: 'Efectivo' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar viaje' }))

    await waitFor(() => expect(alGuardar).toHaveBeenCalledTimes(1))
    expect(alGuardar.mock.calls[0]![0]).toMatchObject({
      conductor_id: IDS_DEMO.conductor,
      vehiculo_id: IDS_DEMO.vehiculoPrincipal,
      empresa_id: IDS_DEMO.empresaParticular,
      tarifa_id: null,
      pago_movil_manual: 12000,
      fecha: hoyIso(),
    })
    const guardado = await db.viajes.filter((v) => v.nombre_pasajero === 'Cliente Calle').first()
    expect(guardado).toMatchObject({ origen_registro: 'conductor', pago_movil: 12000, valor: 2400, monto_manual: true, estado_pago: 'pagado' })
  })
})
