import { render, screen } from '@testing-library/react'
import { InsigniaPago, InsigniaPagoViaje } from './InsigniaPago'

describe('InsigniaPago', () => {
  it.each([
    [{ estado: 'pagado' as const }, 'Pagado'],
    [{ estado: 'pagado' as const, medio: 'efectivo' as const }, 'Pagado · Efectivo'],
    [{ estado: 'pagado' as const, medio: 'transferencia' as const }, 'Pagado · Transferencia'],
    [{ estado: 'pendiente' as const }, 'Por cobrar'],
    [{ estado: 'pendiente' as const, medio: 'transferencia' as const }, 'Por cobrar · Transferencia'],
    [{ estado: 'pendiente' as const, medio: 'pendiente' as const, dias: 34 }, 'Por cobrar · 34 días'],
    [{ estado: 'parcial' as const, faltante: 7800 }, 'Parcial · faltan $7.800'],
  ])('%o → "%s"', (props, texto) => {
    render(<InsigniaPago {...props} />)
    expect(screen.getByText(texto)).toBeInTheDocument()
  })

  it('pagado usa el tono éxito y pendiente el tono alerta, siempre con icono oculto', () => {
    const { container, rerender } = render(<InsigniaPago estado="pagado" />)
    const insignia = container.firstElementChild as HTMLElement
    expect(insignia).toHaveClass('bg-exito-suave', 'text-exito')
    expect(insignia.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    rerender(<InsigniaPago estado="pendiente" />)
    expect(container.firstElementChild).toHaveClass('bg-alerta-suave', 'text-alerta')
  })

  it('sobre tinta usa exito-oscuro y logo-mas', () => {
    const { container, rerender } = render(<InsigniaPago estado="pagado" sobreOscuro />)
    expect(container.firstElementChild).toHaveClass('bg-tinta-2', 'text-exito-oscuro')
    rerender(<InsigniaPago estado="pendiente" sobreOscuro />)
    expect(container.firstElementChild).toHaveClass('text-logo-mas')
  })

  it('InsigniaPagoViaje solo se muestra en viajes completados', () => {
    const { container, rerender } = render(
      <InsigniaPagoViaje viaje={{ estado: 'en_curso', estado_pago: 'pendiente', medio_pago: 'pendiente' }} />,
    )
    expect(container).toBeEmptyDOMElement()
    rerender(<InsigniaPagoViaje viaje={{ estado: 'completado', estado_pago: 'pagado', medio_pago: 'efectivo' }} />)
    expect(screen.getByText('Pagado · Efectivo')).toBeInTheDocument()
  })
})
