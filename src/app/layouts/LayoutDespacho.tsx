import { LayoutGrid, ListChecks, Plus, UserRound } from 'lucide-react'
import type { EnlaceNav } from '@/componentes/ui'
import { LayoutPanel, type GrupoPanel } from './LayoutPanel'

const gruposDespacho: readonly GrupoPanel[] = [
  {
    secciones: [
      { a: '/despacho', etiqueta: 'Despacho', Icono: LayoutGrid },
      { a: '/despacho/viajes', etiqueta: 'Viajes', Icono: ListChecks },
      { a: '/despacho/perfil', etiqueta: 'Perfil', Icono: UserRound },
    ],
  },
]

// "Nuevo viaje" es la acción principal persistente: círculo primario centrado (spec UX §2.2)
const navDespacho: readonly EnlaceNav[] = [
  { a: '/despacho', etiqueta: 'Despacho', Icono: LayoutGrid, exacto: true, activoEn: ['/despacho/viaje'] },
  { a: '/despacho/nuevo', etiqueta: 'Nuevo viaje', Icono: Plus, destacado: true },
  { a: '/despacho/viajes', etiqueta: 'Viajes', Icono: ListChecks },
  { a: '/despacho/perfil', etiqueta: 'Perfil', Icono: UserRound },
]

/** Layout del despachador: sidebar tinta en escritorio con "Nuevo viaje" en la barra superior; NavInferior en móvil. */
export function LayoutDespacho() {
  return (
    <LayoutPanel
      grupos={gruposDespacho}
      nombrePorDefecto="Despachador"
      etiquetaMenu="Menú del despacho"
      accionPrincipal={{ a: '/despacho/nuevo', etiqueta: 'Nuevo viaje' }}
      navInferior={navDespacho}
    />
  )
}
