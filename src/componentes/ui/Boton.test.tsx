import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Boton } from './Boton'

describe('Boton', () => {
  it('usa type="button" por defecto', () => {
    render(<Boton>Guardar</Boton>)
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute('type', 'button')
  })

  it('respeta type="submit" explícito', () => {
    render(<Boton type="submit">Ingresar</Boton>)
    expect(screen.getByRole('button', { name: 'Ingresar' })).toHaveAttribute('type', 'submit')
  })

  it('soloIcono expone aria-label como nombre accesible y no renderiza children', () => {
    render(
      <Boton soloIcono aria-label="Tomar foto" icono={<svg aria-hidden="true" />}>
        Texto oculto
      </Boton>,
    )
    const boton = screen.getByRole('button', { name: 'Tomar foto' })
    expect(boton).toHaveAttribute('aria-label', 'Tomar foto')
    expect(boton).not.toHaveTextContent('Texto oculto')
  })

  it('disabled bloquea el clic', async () => {
    const usuario = userEvent.setup()
    const alClic = vi.fn()
    render(
      <Boton disabled onClick={alClic}>
        Deshabilitado
      </Boton>,
    )
    const boton = screen.getByRole('button', { name: 'Deshabilitado' })
    expect(boton).toBeDisabled()
    await usuario.click(boton)
    expect(alClic).not.toHaveBeenCalled()
  })

  it('habilitado dispara onClick', async () => {
    const usuario = userEvent.setup()
    const alClic = vi.fn()
    render(<Boton onClick={alClic}>Ok</Boton>)
    await usuario.click(screen.getByRole('button', { name: 'Ok' }))
    expect(alClic).toHaveBeenCalledTimes(1)
  })

  it('cargando deshabilita, pone aria-busy y muestra el texto de carga', async () => {
    const usuario = userEvent.setup()
    const alClic = vi.fn()
    render(
      <Boton cargando textoCargando="Guardando…" onClick={alClic}>
        Guardar
      </Boton>,
    )
    const boton = screen.getByRole('button', { name: 'Guardando…' })
    expect(boton).toBeDisabled()
    expect(boton).toHaveAttribute('aria-busy', 'true')
    await usuario.click(boton)
    expect(alClic).not.toHaveBeenCalled()
  })
})
