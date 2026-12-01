import { useMatches } from 'react-router'

/**
 * Metadatos de ruta que leen los layouts (campo `handle` de la ruta en rutas.tsx).
 *
 * @example
 * { path: 'viaje/nuevo', element: <NuevoViajeConductor />, handle: { flujo: true, ancho: 'formulario' } satisfies HandleRuta }
 */
export interface HandleRuta {
  /**
   * Pantalla de flujo (Registrar viaje, Viaje en curso, Completar viaje, Registrar carga, Subir pago):
   * en móvil el LayoutConductor oculta la NavInferior y reserva el alto de la BarraAccionFija.
   */
  flujo?: boolean
  /**
   * Contenedor que aplica el layout del conductor:
   * - 'resumen' (default): max-w-[1120px], px-5 / lg:px-8, py-5 / lg:py-8
   * - 'formulario': max-w-[640px], mismos márgenes
   * - 'completo': sin contenedor; la pantalla maneja su ancho y márgenes (encabezados tinta a sangre)
   */
  ancho?: 'resumen' | 'formulario' | 'completo'
  /** Título corto de la página para la barra superior del admin */
  titulo?: string
}

/** Combina los `handle` de las rutas activas (la más profunda gana). */
export function useHandleRuta(): HandleRuta {
  const matches = useMatches()
  return matches.reduce<HandleRuta>((acumulado, m) => {
    const handle = m.handle as HandleRuta | undefined
    return handle ? { ...acumulado, ...handle } : acumulado
  }, {})
}
