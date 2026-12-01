import { render, screen } from '@testing-library/react'
import { CampoTexto } from './CampoTexto'

describe('CampoTexto', () => {
  it('asocia el label al input', () => {
    render(<CampoTexto etiqueta="Origen" />)
    const input = screen.getByLabelText('Origen')
    expect(input.tagName).toBe('INPUT')
    expect(screen.getByRole('textbox', { name: 'Origen' })).toBe(input)
  })

  it('respeta un id explícito', () => {
    render(<CampoTexto etiqueta="Destino" id="destino" />)
    expect(screen.getByLabelText('Destino')).toHaveAttribute('id', 'destino')
  })

  it('sin error ni ayuda no marca aria-invalid ni aria-describedby', () => {
    render(<CampoTexto etiqueta="Origen" />)
    const input = screen.getByLabelText('Origen')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).not.toHaveAttribute('aria-describedby')
  })

  it('con error marca aria-invalid y lo describe', () => {
    render(<CampoTexto etiqueta="RUT o correo" error="Ingresa un RUT válido o un correo" />)
    const input = screen.getByLabelText('RUT o correo')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription('Ingresa un RUT válido o un correo')
    // Sin role="alert" por campo (problema 5.6): el resumen de errores lo da un Aviso del formulario
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('con ayuda la describe sin marcar inválido', () => {
    render(<CampoTexto etiqueta="Odómetro" ayuda="Precargado desde el vehículo" />)
    const input = screen.getByLabelText('Odómetro')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveAccessibleDescription('Precargado desde el vehículo')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('opcional agrega el sufijo a la etiqueta', () => {
    render(<CampoTexto etiqueta="Observaciones" opcional />)
    expect(screen.getByLabelText('Observaciones (opcional)')).toBeInTheDocument()
  })

  it('el error tiene prioridad sobre la ayuda', () => {
    render(<CampoTexto etiqueta="Odómetro" ayuda="Ayuda" error="Error" />)
    expect(screen.getByLabelText('Odómetro')).toHaveAccessibleDescription('Error')
  })
})
