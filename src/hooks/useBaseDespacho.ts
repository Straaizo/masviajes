import { useLocation } from 'react-router'

/**
 * Base de las rutas del despacho según dónde se monta la pantalla:
 * '/admin/despacho' dentro del panel admin, '/despacho' para el despachador.
 * Usar para armar enlaces: `${base}/nuevo`, `${base}/viaje/${id}`.
 */
export function useBaseDespacho(): '/admin/despacho' | '/despacho' {
  const { pathname } = useLocation()
  return pathname.startsWith('/admin') ? '/admin/despacho' : '/despacho'
}
