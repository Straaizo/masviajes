import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TablaResponsive, type ColumnaTabla } from './TablaResponsive'

interface Fila {
  id: string
  codigo: string
  ruta: string
  km: number
  estado: string
}

const filas: Fila[] = [
  { id: '1', codigo: 'VJ-0142', ruta: 'Santiago → Rancagua', km: 87, estado: 'Por revisar' },
  { id: '2', codigo: 'VJ-0143', ruta: 'Rancagua → Talca', km: 172, estado: 'Aprobado' },
]

const columnas: ColumnaTabla<Fila>[] = [
  { clave: 'codigo', titulo: 'Código', celda: (f) => f.codigo, prioridad: 2 },
  { clave: 'ruta', titulo: 'Ruta', celda: (f) => f.ruta, prioridad: 1 },
  { clave: 'estado', titulo: 'Estado', celda: (f) => f.estado, prioridad: 1 },
  { clave: 'km', titulo: 'Km', celda: (f) => `${f.km} km`, alineacion: 'derecha', ordenable: true, prioridad: 1 },
]

function renderizar(props: Partial<Parameters<typeof TablaResponsive<Fila>>[0]> = {}) {
  return render(
    <MemoryRouter initialEntries={['/admin/viajes']}>
      <Routes>
        <Route
          path="/admin/viajes"
          element={
            <TablaResponsive
              columnas={columnas}
              filas={filas}
              claveFila={(f) => f.id}
              tituloAccesible="Viajes"
              {...props}
            />
          }
        />
        <Route path="/admin/viajes/:id" element={<p>Detalle</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('TablaResponsive', () => {
  it('renderiza una tabla real con caption y encabezados', () => {
    renderizar()
    const tabla = screen.getByRole('table', { name: 'Viajes' })
    expect(within(tabla).getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Código',
      'Ruta',
      'Estado',
      'Km',
    ])
    expect(within(tabla).getAllByRole('row')).toHaveLength(3)
  })

  it('renderiza la versión móvil con las columnas de prioridad 1', () => {
    renderizar()
    const lista = screen.getByRole('list', { name: 'Viajes' })
    const items = within(lista).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Santiago → Rancagua')
    expect(items[0]).toHaveTextContent('Por revisar')
    expect(items[0]).toHaveTextContent('87 km')
    expect(items[0]).not.toHaveTextContent('VJ-0142')
  })

  it('aria-sort y botón de orden en columnas ordenables', async () => {
    const usuario = userEvent.setup()
    const alOrdenar = vi.fn()
    renderizar({ orden: { clave: 'km', direccion: 'desc' }, alOrdenar })
    const tabla = screen.getByRole('table')
    const encabezado = within(tabla).getByRole('columnheader', { name: 'Km' })
    expect(encabezado).toHaveAttribute('aria-sort', 'descending')
    expect(within(tabla).getByRole('columnheader', { name: 'Ruta' })).not.toHaveAttribute('aria-sort')
    await usuario.click(within(encabezado).getByRole('button', { name: 'Km' }))
    expect(alOrdenar).toHaveBeenCalledWith('km')
  })

  it('con enlaceFila la primera celda es un enlace y la fila navega', async () => {
    const usuario = userEvent.setup()
    renderizar({ enlaceFila: (f) => `/admin/viajes/${f.id}` })
    const tabla = screen.getByRole('table')
    expect(within(tabla).getByRole('link', { name: 'VJ-0142' })).toHaveAttribute('href', '/admin/viajes/1')
    await usuario.click(within(tabla).getByText('172 km'))
    expect(screen.getByText('Detalle')).toBeInTheDocument()
  })

  it('alPresionarFila se llama al hacer clic en la fila', async () => {
    const usuario = userEvent.setup()
    const alPresionarFila = vi.fn()
    renderizar({ alPresionarFila })
    await usuario.click(within(screen.getByRole('table')).getByText('Rancagua → Talca'))
    expect(alPresionarFila).toHaveBeenCalledWith(filas[1])
  })

  it('sin filas muestra el estado vacío', () => {
    renderizar({ filas: [], vacio: <p>Aún no hay viajes</p> })
    expect(screen.getByText('Aún no hay viajes')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('cargando muestra esqueletos y marca aria-busy', () => {
    renderizar({ cargando: true })
    const tabla = screen.getByRole('table')
    expect(tabla).toHaveAttribute('aria-busy', 'true')
    expect(within(tabla).queryByText('VJ-0142')).not.toBeInTheDocument()
  })

  it('paginación muestra el rango y deshabilita Anterior en la primera página', async () => {
    const usuario = userEvent.setup()
    const alCambiar = vi.fn()
    renderizar({ paginacion: { pagina: 1, tamanoPagina: 20, total: 248, alCambiar } })
    expect(screen.getByText('Mostrando 1–20 de 248')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled()
    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(alCambiar).toHaveBeenCalledWith(2)
  })

  describe('seleccionable', () => {
    function TablaSeleccion({ alCambiar }: { alCambiar?: (s: Set<string>) => void }) {
      const [seleccion, setSeleccion] = useState<Set<string>>(new Set())
      return (
        <MemoryRouter>
          <TablaResponsive
            columnas={columnas}
            filas={filas}
            claveFila={(f) => f.id}
            tituloAccesible="Viajes"
            seleccionable={{
              seleccion,
              alCambiar: (s) => {
                setSeleccion(s)
                alCambiar?.(s)
              },
              etiquetaFila: (f) => `Seleccionar ${f.codigo}`,
            }}
            pieCeldas={{ codigo: 'Totales', km: '259 km' }}
          />
        </MemoryRouter>
      )
    }

    it('marca filas con la casilla y "Seleccionar todas" queda indeterminada', async () => {
      const usuario = userEvent.setup()
      const alCambiar = vi.fn()
      render(<TablaSeleccion alCambiar={alCambiar} />)
      const tabla = screen.getByRole('table')
      await usuario.click(within(tabla).getByRole('checkbox', { name: 'Seleccionar VJ-0142' }))
      expect(alCambiar).toHaveBeenLastCalledWith(new Set(['1']))
      const todas = within(tabla).getByRole('checkbox', { name: 'Seleccionar todas' })
      expect(todas).toBePartiallyChecked()
      expect(within(tabla).getByRole('checkbox', { name: 'Seleccionar VJ-0142' })).toBeChecked()
    })

    it('"Seleccionar todas" marca y desmarca todas las filas', async () => {
      const usuario = userEvent.setup()
      const alCambiar = vi.fn()
      render(<TablaSeleccion alCambiar={alCambiar} />)
      const tabla = screen.getByRole('table')
      const todas = within(tabla).getByRole('checkbox', { name: 'Seleccionar todas' })
      await usuario.click(todas)
      expect(alCambiar).toHaveBeenLastCalledWith(new Set(['1', '2']))
      expect(todas).toBeChecked()
      await usuario.click(todas)
      expect(alCambiar).toHaveBeenLastCalledWith(new Set())
    })

    it('sin enlace ni acción, presionar la fila alterna su selección (una sola vez)', async () => {
      const usuario = userEvent.setup()
      const alCambiar = vi.fn()
      render(<TablaSeleccion alCambiar={alCambiar} />)
      const tabla = screen.getByRole('table')
      await usuario.click(within(tabla).getByText('172 km'))
      expect(alCambiar).toHaveBeenCalledTimes(1)
      expect(within(tabla).getByRole('checkbox', { name: 'Seleccionar VJ-0143' })).toBeChecked()
    })

    it('en móvil cada tarjeta es una casilla y el pie de totales se muestra alineado', async () => {
      const usuario = userEvent.setup()
      render(<TablaSeleccion />)
      const lista = screen.getByRole('list', { name: 'Viajes' })
      const casillas = within(lista).getAllByRole('checkbox')
      expect(casillas).toHaveLength(2)
      await usuario.click(within(lista).getByText('Rancagua → Talca'))
      expect(casillas[1]).toBeChecked()
      const pie = within(screen.getByRole('table')).getAllByRole('rowgroup').at(-1)
      expect(pie).toHaveTextContent('Totales')
      expect(pie).toHaveTextContent('259 km')
    })
  })

  it('agruparPor agrega un encabezado por grupo con su total', () => {
    renderizar({
      agruparPor: (f) => ({ clave: f.id, titulo: `Grupo ${f.codigo}`, total: `${f.km} km` }),
      encabezadoTono: 'planilla',
    })
    const tabla = screen.getByRole('table')
    expect(within(tabla).getByRole('rowheader', { name: /Grupo VJ-0142/ })).toHaveTextContent('87 km')
    expect(screen.getByRole('heading', { name: /Grupo VJ-0143/ })).toBeInTheDocument()
  })
})
