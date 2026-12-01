import { Navigate, Outlet, useLocation } from 'react-router'
import { RUTA_INICIO, useSesion } from '@/stores/sesion'
import type { Rol } from '@/tipos/modelo'

/** Exige sesión y uno de los roles indicados; si el rol no corresponde, redirige al inicio de su rol. */
export function RutaProtegida({ rol }: { rol: Rol | readonly Rol[] }) {
  const usuario = useSesion((s) => s.usuario)
  const ubicacion = useLocation()
  if (!usuario) return <Navigate to="/ingreso" replace state={{ desde: ubicacion.pathname }} />
  const permitidos: readonly Rol[] = typeof rol === 'string' ? [rol] : rol
  if (!permitidos.includes(usuario.rol)) return <Navigate to={RUTA_INICIO[usuario.rol]} replace />
  return <Outlet />
}
