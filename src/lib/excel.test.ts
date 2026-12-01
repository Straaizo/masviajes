import { construirLibro, type HojaExcel } from './excel'

describe('construirLibro', () => {
  it('crea una hoja por bloque con encabezados en español y montos numéricos con formato CLP', async () => {
    const hojas: HojaExcel[] = [
      {
        nombre: 'Cargas',
        columnas: [
          { titulo: 'Fecha y hora', tipo: 'fechaHora' },
          { titulo: 'Estación', tipo: 'texto' },
          { titulo: 'Litros', tipo: 'litros' },
          { titulo: 'Total', tipo: 'clp' },
        ],
        filas: [[new Date(2026, 10, 27, 14, 5), 'Copec Ruta 5', 38.2, 41256]],
      },
      { nombre: 'TAG', columnas: [{ titulo: 'Monto', tipo: 'clp' }], filas: [] },
    ]
    const { libro } = await construirLibro(hojas)
    expect(libro.SheetNames).toEqual(['Cargas', 'TAG'])
    const ws = libro.Sheets.Cargas!
    expect(ws.A1?.v).toBe('Fecha y hora')
    expect(ws.D1?.v).toBe('Total')
    expect(ws.D2).toMatchObject({ t: 'n', v: 41256, z: '"$"#,##0' })
    expect(ws.C2).toMatchObject({ t: 'n', v: 38.2, z: '#,##0.0' })
    expect(ws.A2).toMatchObject({ t: 'd', z: 'dd-mm-yyyy hh:mm' })
    expect(ws.B2).toMatchObject({ t: 's', v: 'Copec Ruta 5' })
  })
})
