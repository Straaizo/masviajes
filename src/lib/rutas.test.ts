import { comunaDeDireccion, coordenadasConocidas, esComunaRM, sugerenciasLocales, estimarRutaLocal, kmCorregidos, minutosEstimados, nombreCalza } from './rutas'
import { extraerComuna, generarComentario } from './tarifas'

describe('comunaDeDireccion', () => {
  it('toma la comuna e ignora región y país (formato Google)', () => {
    expect(comunaDeDireccion('Av. Apoquindo 4500, Las Condes, Región Metropolitana, Chile')).toBe('Las Condes')
    expect(comunaDeDireccion('Av. Apoquindo 4500, Las Condes')).toBe('Las Condes')
    expect(comunaDeDireccion('Maipú')).toBe('Maipú')
  })

  it('el comentario de pago no queda como "Traslado Chile a Chile"', () => {
    expect(extraerComuna('Los Leones 1200, Ñuñoa, Región Metropolitana, Chile')).toBe('Ñuñoa')
    expect(
      generarComentario('Av. Pajaritos 2500, Maipú, Región Metropolitana, Chile', 'Aeropuerto AMB, Pudahuel, Chile', 1),
    ).toBe('Traslado Maipú a Pudahuel')
  })
})

describe('estimarRutaLocal', () => {
  it('estima km y minutos entre comunas conocidas', () => {
    const r = estimarRutaLocal('Av. Pajaritos 2500, Maipú', 'Av. Los Conquistadores 1700, Providencia')
    expect(r?.fuente).toBe('simulada')
    expect(r!.km).toBeGreaterThan(12)
    expect(r!.km).toBeLessThan(25)
    expect(r!.minutos).toBe(minutosEstimados(r!.km))
  })

  it('reconoce el aeropuerto aunque no termine en comuna', () => {
    const r = estimarRutaLocal('Aeropuerto internacional', 'Av. Apoquindo 4500, Las Condes')
    expect(r!.km).toBeGreaterThan(20)
  })

  it('misma comuna: mínimo de 4 km', () => {
    expect(estimarRutaLocal('Calle A 1, Ñuñoa', 'Calle B 2, Ñuñoa')?.km).toBe(4)
  })

  it('es simétrica y determinista', () => {
    const ida = estimarRutaLocal('X 1, La Florida', 'Y 2, Vitacura')
    const vuelta = estimarRutaLocal('Y 2, Vitacura', 'X 1, La Florida')
    expect(ida).toEqual(vuelta)
  })

  it('devuelve null si no reconoce la comuna', () => {
    expect(estimarRutaLocal('Calle sin comuna', 'Av. Apoquindo 4500, Las Condes')).toBeNull()
  })
})

describe('kmCorregidos', () => {
  it('marca solo diferencias mayores a 0,1 km', () => {
    expect(kmCorregidos(18.4, 18.4)).toBe(false)
    expect(kmCorregidos(18.5, 18.4)).toBe(false)
    expect(kmCorregidos(21, 18.4)).toBe(true)
    expect(kmCorregidos(null, 18.4)).toBe(false)
    expect(kmCorregidos(10, null)).toBe(false)
  })
})

describe('nombreCalza', () => {
  it('ignora tildes, números y palabras de relleno', () => {
    expect(nombreCalza('Raul Gajardo Gajardo 888', 'Raúl Gajardo Gajardo')).toBe(true)
    expect(nombreCalza('av apoquindo 4500', 'Avenida Apoquindo')).toBe(true)
    expect(nombreCalza('apoqu', 'Avenida Apoquindo')).toBe(true)
    expect(nombreCalza('Buin', 'Buin')).toBe(true)
  })
  it('no calza con otros nombres', () => {
    expect(nombreCalza('Gran Avenida', 'Gran Torre Costanera')).toBe(false)
    expect(nombreCalza('asdf qwerty', 'Avenida Apoquindo')).toBe(false)
    expect(nombreCalza('123', 'Avenida Apoquindo')).toBe(false)
  })
  it('reconoce comunas de la RM', () => {
    expect(esComunaRM('Ñuñoa')).toBe(true)
    expect(esComunaRM('Condominio Rucalhue')).toBe(false)
  })
})

describe('sugerencias instantáneas', () => {
  it('sugiere lugares típicos y comunas sin conexión', () => {
    expect(sugerenciasLocales('aerop')[0]).toEqual({
      direccion: 'Aeropuerto de Santiago, Pudahuel',
      titulo: 'Aeropuerto de Santiago',
      detalle: 'Pudahuel',
    })
    expect(sugerenciasLocales('bu').map((s) => s.direccion)).toContain('Buin')
    expect(sugerenciasLocales('nunoa')[0]?.titulo).toBe('Ñuñoa')
    expect(sugerenciasLocales('x')).toEqual([])
  })
  it('conoce las coordenadas de lugares típicos y comunas', () => {
    expect(coordenadasConocidas('Costanera Center, Providencia')).not.toBeNull()
    expect(coordenadasConocidas('buin')).not.toBeNull()
    expect(coordenadasConocidas('Calle cualquiera 1, Buin')).toBeNull()
  })
})
