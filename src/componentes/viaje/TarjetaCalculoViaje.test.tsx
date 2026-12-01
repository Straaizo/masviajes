import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CONFIGURACION_DEFECTO, tarifasSemilla } from '@/datos/semilla'
import { calcularCobroViaje } from '@/lib/tarifas'
import type { TarifaFijaPasajero, TarifaVariable } from '@/tipos/modelo'
import { TarjetaCalculoViaje } from './TarjetaCalculoViaje'

const variable = tarifasSemilla.find((t) => t.id === 't-maipo-oficina') as TarifaVariable
const fija = tarifasSemilla.find((t) => t.id === 't-planta-norte') as TarifaFijaPasajero
const config = CONFIGURACION_DEFECTO

/** Fila del <dl> (dt + dd) cuyo término contiene el texto. */
function filaDesglose(texto: string | RegExp) {
  const termino = screen.getAllByRole('term').find((dt) => (typeof texto === 'string' ? dt.textContent?.includes(texto) : texto.test(dt.textContent ?? '')))
  if (!termino) throw new Error(`Sin fila ${texto}`)
  return termino.parentElement as HTMLElement
}

describe('TarjetaCalculoViaje', () => {
  it('tarifa variable: Pago Móvil, desglose de 5 líneas y comisión', async () => {
    const usuario = userEvent.setup()
    const alEditarManual = vi.fn()
    const calculo = calcularCobroViaje({ tarifa: variable, config, km: 18.4, minutos: 32, peaje: 1850, estacionamiento: 0 })
    // 2.100 + 18,4 × 720 + 32 × 150 + 1.850 = 21.998 · 20 % = 4.400
    expect(calculo.pago_movil).toBe(21998)
    render(
      <TarjetaCalculoViaje calculo={calculo} tarifa={variable} km={18.4} minutos={32} rol="conductor" alEditarManual={alEditarManual} />,
    )
    expect(screen.getByText('$21.998')).toBeInTheDocument()
    expect(filaDesglose('Tarifa base')).toHaveTextContent('$2.100')
    const km = filaDesglose('kilómetros')
    expect(km).toHaveTextContent('18,4 kilómetros por 720 pesos')
    expect(km).toHaveTextContent('$13.248')
    expect(filaDesglose('minutos por')).toHaveTextContent('$4.800')
    expect(filaDesglose('Peaje')).toHaveTextContent('$1.850')
    expect(filaDesglose('Estacionamiento')).toHaveTextContent('$0')
    expect(screen.getByText('Lo que ganas · 20 %')).toBeInTheDocument()
    expect(screen.getByText('$4.400')).toBeInTheDocument()
    expect(screen.queryByText('Precio manual')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Total del viaje $21.998, lo que ganas $4.400')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar monto a mano' }))
    expect(alEditarManual).toHaveBeenCalledTimes(1)
  })

  it('datos incompletos: "—" atenuado, guía y "—" en la línea sin dato', () => {
    const calculo = calcularCobroViaje({ tarifa: variable, config, km: 0, minutos: 20, peaje: 0, estacionamiento: 0 })
    render(<TarjetaCalculoViaje calculo={calculo} tarifa={variable} km={null} minutos={20} rol="conductor" />)
    expect(screen.getAllByText('—')[0]).toHaveClass('text-sobre-oscuro-2')
    expect(screen.getByText('Ingresa km y hora de término para calcular')).toBeInTheDocument()
    expect(within(filaDesglose('Kilómetros sin ingresar')).getByRole('definition')).toHaveTextContent('—')
  })

  it('tarifa fija por pasajero: tarifa del pasajero y minutos extra', () => {
    const calculo = calcularCobroViaje({ tarifa: fija, config, km: 30, minutos: 58, peaje: 0, estacionamiento: 0, nombre_pasajero: 'Ana Castro' })
    render(<TarjetaCalculoViaje calculo={calculo} tarifa={fija} km={30} minutos={58} nombrePasajero="Ana Castro" rol="admin" modo="lectura" />)
    expect(filaDesglose('Tarifa pasajero · Ana Castro')).toHaveTextContent('$19.000')
    expect(filaDesglose('Minutos extra')).toHaveTextContent('13 × $230')
    expect(filaDesglose('Minutos extra')).toHaveTextContent('$2.990')
    expect(screen.getByText('Pago al conductor · 20 %')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('sin tarifa (particular): campo Pago Móvil dentro de la tarjeta y comisión en vivo', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    const calculo = calcularCobroViaje({ tarifa: null, config, km: 10, minutos: 20, peaje: 1200, estacionamiento: 0, pago_movil_manual: 15000 })
    render(
      <TarjetaCalculoViaje
        calculo={calculo}
        tarifa={null}
        km={10}
        minutos={20}
        rol="conductor"
        manual={{ valor: 15000, alCambiar }}
        alEditarManual={() => {}}
      />,
    )
    expect(screen.getByText('Precio manual')).toBeInTheDocument()
    const campo = screen.getByRole('textbox', { name: 'Monto cobrado al cliente' })
    expect(campo).toHaveValue('15.000')
    expect(screen.getByText('$3.000')).toBeInTheDocument()
    expect(screen.queryByText('Tarifa base')).not.toBeInTheDocument()
    expect(filaDesglose('Peaje')).toHaveTextContent('$1.200')
    expect(screen.queryByRole('button', { name: 'Ingresar monto a mano' })).not.toBeInTheDocument()
    await usuario.clear(campo)
    await usuario.type(campo, '18000')
    expect(alCambiar).toHaveBeenLastCalledWith(18000)
  })

  it('edición admin: muestra el Pago Móvil anterior tachado cuando cambió', () => {
    const calculo = calcularCobroViaje({ tarifa: variable, config, km: 20, minutos: 32, peaje: 1850, estacionamiento: 0 })
    render(<TarjetaCalculoViaje calculo={calculo} tarifa={variable} km={20} minutos={32} rol="admin" anterior={21998} />)
    expect(screen.getByText('Antes $21.998').tagName).toBe('S')
  })
})
