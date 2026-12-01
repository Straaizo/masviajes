import { Fuel, House, Route, UserRound, Wallet } from 'lucide-react'

/** Destinos principales del conductor (NavInferior en móvil, barra superior desde lg). Máximo 5. */
export const enlacesConductor = [
  { a: '/app', etiqueta: 'Hoy', Icono: House, exacto: true },
  { a: '/app/viajes', etiqueta: 'Mis viajes', Icono: Route, exacto: false },
  { a: '/app/combustible', etiqueta: 'Combustible', Icono: Fuel, exacto: false },
  { a: '/app/pagos', etiqueta: 'Pagos', Icono: Wallet, exacto: false },
  { a: '/app/perfil', etiqueta: 'Perfil', Icono: UserRound, exacto: false },
] as const
