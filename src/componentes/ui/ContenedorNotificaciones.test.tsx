import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cerrarNotificacion, notificar } from '@/stores/notificaciones'
import { ContenedorNotificaciones } from './ContenedorNotificaciones'

describe('ContenedorNotificaciones', () => {
  afterEach(() => {
    act(() => cerrarNotificacion())
    vi.useRealTimers()
  })

  it('anuncia la notificación en una región aria-live', () => {
    render(<ContenedorNotificaciones />)
    act(() => {
      notificar({ texto: 'Carga guardada' })
    })
    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveTextContent('Carga guardada')
  })

  it('"Deshacer" ejecuta la acción y cierra', async () => {
    const usuario = userEvent.setup()
    const deshacer = vi.fn()
    render(<ContenedorNotificaciones />)
    act(() => {
      notificar({ texto: 'Pórtico eliminado', accion: { texto: 'Deshacer', alPresionar: deshacer } })
    })
    await usuario.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(deshacer).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Pórtico eliminado')).not.toBeInTheDocument()
  })

  it('se cierra sola tras la duración', () => {
    vi.useFakeTimers()
    render(<ContenedorNotificaciones />)
    act(() => {
      notificar({ texto: 'Viaje iniciado', duracion: 6000 })
    })
    expect(screen.getByText('Viaje iniciado')).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(6000)
    })
    expect(screen.queryByText('Viaje iniciado')).not.toBeInTheDocument()
  })

  it('con acción no se cierra mientras tiene el puntero encima', () => {
    vi.useFakeTimers()
    render(<ContenedorNotificaciones />)
    act(() => {
      notificar({ texto: 'Pórtico eliminado', accion: { texto: 'Deshacer', alPresionar: () => {} } })
    })
    const deshacer = screen.getByRole('button', { name: 'Deshacer' })
    act(() => {
      deshacer.parentElement?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    })
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(screen.getByText('Pórtico eliminado')).toBeInTheDocument()
  })

  it('una nueva notificación reemplaza a la anterior', () => {
    render(<ContenedorNotificaciones />)
    act(() => {
      notificar({ texto: 'Primera' })
      notificar({ texto: 'Segunda' })
    })
    expect(screen.queryByText('Primera')).not.toBeInTheDocument()
    expect(screen.getByText('Segunda')).toBeInTheDocument()
  })
})
