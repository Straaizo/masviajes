import { buscarDirecciones, calcularRuta, ErrorMapas } from './mapas'

const photon = (features: unknown[]) => new Response(JSON.stringify({ type: 'FeatureCollection', features }))
const calle = (name: string, district: string, lng: number, lat: number) => ({
  properties: { type: 'street', name, district, city: 'Santiago', state: 'Región Metropolitana de Santiago' },
  geometry: { coordinates: [lng, lat] },
})
const lugar = (name: string, street: string, housenumber: string, city: string, lng: number, lat: number) => ({
  properties: { type: 'house', name, street, housenumber, city, state: 'Región Metropolitana de Santiago' },
  geometry: { coordinates: [lng, lat] },
})

function responder(fn: (url: string) => Response) {
  const mock = vi.fn((url: string) => Promise.resolve(fn(url)))
  vi.stubGlobal('fetch', mock)
  return mock
}

describe('mapas (OpenStreetMap, sin clave de Google)', () => {
  it('sugiere "Calle número, Comuna" (comuna desde district) y lugares con su calle como detalle', async () => {
    responder(() =>
      photon([
        calle('Avenida Apoquindo', 'Las Condes', -70.5947, -33.4164),
        calle('Avenida Apoquindo', 'Las Condes', -70.5832, -33.4143),
        lugar('Aeropuerto Internacional Arturo Merino Benítez', 'Armando Cortínez Oriente', '1704', 'Pudahuel', -70.79, -33.389),
      ]),
    )
    const lista = await buscarDirecciones('apoquindo 4500', 's1')
    expect(lista.map((s) => s.direccion)).toEqual([
      'Avenida Apoquindo 4500, Las Condes',
      'Aeropuerto Internacional Arturo Merino Benítez, Pudahuel',
    ])
    expect(lista[0]).toMatchObject({ titulo: 'Avenida Apoquindo 4500', detalle: 'Las Condes' })
    expect(lista[1]).toMatchObject({
      titulo: 'Aeropuerto Internacional Arturo Merino Benítez',
      detalle: 'Armando Cortínez Oriente 1704 · Pudahuel',
    })
  })

  it('calcula la ruta por calles con OSRM usando las coordenadas de la sugerencia elegida', async () => {
    const fetch = responder((url) => {
      if (!url.includes('photon')) return new Response(JSON.stringify({ code: 'Ok', routes: [{ distance: 29776.6, duration: 1903.6 }] }))
      const q = new URL(url).searchParams.get('q')
      // Photon recibe la calle sin número ni comuna
      return q === 'Los Leones'
        ? photon([calle('Los Leones', 'Providencia', -70.6, -33.42)])
        : photon([calle('Calle Destino', 'Pudahuel', -70.9, -33.4), calle('Calle Destino', 'Maipú', -70.75, -33.51)])
    })
    await buscarDirecciones('los leones 1200', 's2')
    const ruta = await calcularRuta('Los Leones 1200, Providencia', 'Calle Destino 99, Maipú')
    expect(ruta).toEqual({ km: 29.8, minutos: 32, fuente: 'osm' })
    const osrm = fetch.mock.calls.map(([u]) => u).find((u) => u.includes('router.project-osrm.org'))
    // OSRM recibe lng,lat; el destino es el de la comuna escrita (Maipú), no el primer resultado
    expect(osrm).toContain('-70.6,-33.42;-70.75,-33.51')
  })

  it('si el mapa solo encuentra la dirección en otra comuna, estima por comuna (no a un lugar equivocado)', async () => {
    responder(() => photon([lugar('Claro Arena', 'Avenida La Plaza', '1', 'Las Condes', -70.5, -33.39)]))
    const ruta = await calcularRuta('Pasaje Inventado 10, Ñuñoa', 'Otra Calle 5, Vitacura')
    expect(ruta.fuente).toBe('simulada')
  })

  it('caso Buin: la comuna sale de city (no del condominio) y «Buin» escrito es la comuna, no la calle Buin de Pudahuel', async () => {
    const fetch = responder((url) => {
      if (!url.includes('photon')) return new Response(JSON.stringify({ code: 'Ok', routes: [{ distance: 2100, duration: 300 }] }))
      const q = new URL(url).searchParams.get('q')
      if (q === 'Raul Gajardo Gajardo')
        return photon([
          {
            properties: { type: 'street', name: 'Raúl Gajardo Gajardo', district: 'Condominio Rucalhue', city: 'Buin' },
            geometry: { coordinates: [-70.7451, -33.7228] },
          },
        ])
      return photon([
        { properties: { type: 'street', name: 'Buin', district: 'Pudahuel', city: 'Pudahuel' }, geometry: { coordinates: [-70.7498, -33.4358] } },
        { properties: { type: 'city', name: 'Buin', state: 'Región Metropolitana de Santiago' }, geometry: { coordinates: [-70.742, -33.732] } },
      ])
    })
    const sugerencias = await buscarDirecciones('Raul Gajardo Gajardo 888', 's4')
    expect(sugerencias[0]).toMatchObject({ direccion: 'Raúl Gajardo Gajardo 888, Buin', detalle: 'Buin' })
    const buin = await buscarDirecciones('Buin', 's5')
    expect(buin[0]).toMatchObject({ direccion: 'Buin', detalle: 'Centro de la comuna' })

    // Escrito a mano sin elegir sugerencia: igual resuelve bien
    const ruta = await calcularRuta('Raul Gajardo Gajardo 888', 'Buin')
    expect(ruta).toEqual({ km: 2.1, minutos: 5, fuente: 'osm' })
    const osrm = fetch.mock.calls.map(([u]) => u).find((u) => u.includes('router.project-osrm.org'))
    expect(osrm).toContain('-70.7451,-33.7228;-70.742,-33.732')
  })

  it('texto sin sentido: no adivina un lugar y pide elegir una sugerencia', async () => {
    responder((url) =>
      url.includes('photon')
        ? photon([{ properties: { type: 'house', name: 'Gran Torre Costanera', city: 'Providencia' }, geometry: { coordinates: [-70.6, -33.41] } }])
        : new Response(JSON.stringify({ code: 'Ok', routes: [{ distance: 99000, duration: 5000 }] })),
    )
    await expect(calcularRuta('asdf qwerty zz', 'Otra cosa rara')).rejects.toBeInstanceOf(ErrorMapas)
  })

  it('sin red usa la estimación por comuna; si tampoco la reconoce, avisa', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('sin red'))))
    expect((await calcularRuta('Pasaje 1, Ñuñoa', 'Pasaje 2, Vitacura')).fuente).toBe('simulada')
    await expect(calcularRuta('Dirección inventada', 'Otra sin comuna')).rejects.toBeInstanceOf(ErrorMapas)
    expect(await buscarDirecciones('apoquindo', 's3')).toEqual([])
  })
})

describe('mapas con Geoapify (clave gratis)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('usa el autocompletar y las rutas de Geoapify', async () => {
    vi.stubEnv('VITE_GEOAPIFY_API_KEY', 'clave-prueba')
    vi.resetModules()
    const m = await import('./mapas')
    const fetch = vi.fn((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            url.includes('/routing')
              ? { results: [{ distance: 12345, time: 1260 }] }
              : {
                  results: [
                    { result_type: 'street', name: 'Avenida Italia', street: 'Avenida Italia', suburb: 'Barrio Italia', city: 'Providencia', lat: -33.44, lon: -70.62 },
                    { result_type: 'city', name: 'Buin', city: 'Buin', lat: -33.73, lon: -70.74 },
                  ],
                },
          ),
        ),
      ),
    )
    vi.stubGlobal('fetch', fetch)
    expect(m.usaGeoapify).toBe(true)
    const lista = await m.buscarDirecciones('avenida italia 1500', 'g1')
    expect(lista[0]).toMatchObject({ direccion: 'Avenida Italia 1500, Providencia', detalle: 'Providencia' })
    expect(fetch.mock.calls[0]![0]).toContain('api.geoapify.com/v1/geocode/autocomplete')
    expect(fetch.mock.calls[0]![0]).toContain('filter=rect%3A')

    const ruta = await m.calcularRuta('Avenida Italia 1500, Providencia', 'Costanera Center, Providencia')
    expect(ruta).toEqual({ km: 12.3, minutos: 21, fuente: 'osm' })
    expect(fetch.mock.calls.at(-1)![0]).toContain('api.geoapify.com/v1/routing')
  })
})
