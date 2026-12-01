import { ArrowLeft, ChevronRight, LogOut, Menu, Plus, X, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useHandleRuta } from '@/app/handle'
import {
  BotonEnlace,
  ContenedorNotificaciones,
  IndicadorConexion,
  Logo,
  NavInferior,
  useDialogo,
  type EnlaceNav,
} from '@/componentes/ui'
import { CONSULTA_LG, useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { iniciales } from '@/lib/texto'
import { useSesion } from '@/stores/sesion'
import { useUiStore } from '@/stores/ui'

export interface SeccionPanel {
  a: string
  etiqueta: string
  Icono: LucideIcon
  /** Pastilla ámbar con un número (0 o undefined no se muestra) */
  contador?: number
  /** Complemento accesible del contador: "viajes sin completar" */
  descripcionContador?: string
}

export interface GrupoPanel {
  /** Título del grupo (no es enlace); sin título para el primer bloque */
  titulo?: string
  secciones: readonly SeccionPanel[]
}

export interface LayoutPanelProps {
  /** Menú lateral agrupado; la primera sección del primer grupo es el inicio del panel */
  grupos: readonly GrupoPanel[]
  /** Nombre por defecto si el usuario no tiene nombre */
  nombrePorDefecto: string
  /** Texto accesible del menú y del enlace del logo */
  etiquetaMenu: string
  /** Botón primario fijo en la barra superior de escritorio (despachador: "Nuevo viaje") */
  accionPrincipal?: { a: string; etiqueta: string }
  /** NavInferior bajo lg (despachador); sin ella se usa solo el drawer */
  navInferior?: readonly EnlaceNav[]
}

function useCerrarSesion() {
  const salir = useSesion((s) => s.salir)
  const navegar = useNavigate()
  return () => {
    salir()
    navegar('/ingreso', { replace: true })
  }
}

// Formularios y detalles del despacho llevan BarraAccionFija: en móvil ocultan la NavInferior
const RUTA_FLUJO = /\/(nuevo|viaje\/[^/]+)$/

/**
 * Layout de panel (administrador y despachador).
 * - ≥ lg: sidebar tinta de 264 px que llega al fondo (columna de la grilla con el contenido sticky de 100dvh)
 *   + barra superior blanca de 64 px (migas, conexión, acción principal, usuario).
 * - < lg: barra superior tinta de 56 px con drawer (<dialog> con foco atrapado, Esc y cierre al navegar);
 *   si hay `navInferior` (despachador) también la NavInferior de 76 px.
 */
export function LayoutPanel({ grupos, nombrePorDefecto, etiquetaMenu, accionPrincipal, navInferior }: LayoutPanelProps) {
  const { titulo = 'Panel', flujo: flujoRuta = false } = useHandleRuta()
  const { pathname } = useLocation()
  const usuario = useSesion((s) => s.usuario)
  const menuAbierto = useUiStore((s) => s.menuAdminAbierto)
  const alternarMenu = useUiStore((s) => s.alternarMenuAdmin)
  const cerrarMenu = useUiStore((s) => s.cerrarMenuAdmin)
  const cerrarSesion = useCerrarSesion()
  const { propsDialogo } = useDialogo({ abierto: menuAbierto, alCerrar: cerrarMenu })
  const nombre = usuario?.nombre ?? nombrePorDefecto
  const secciones = grupos.flatMap((g) => g.secciones)
  const inicio = secciones[0]?.a ?? '/'
  const esEscritorio = useMediaQuery(CONSULTA_LG)
  const flujo = flujoRuta || RUTA_FLUJO.test(pathname.replace(/\/$/, ''))
  const conNav = !!navInferior && !flujo
  const sobre = flujo ? 'barra' : conNav ? 'nav' : 'borde'
  // En pantallas anidadas las migas ("← Despacho") ya llevan de vuelta: en escritorio se oculta el "Volver" del encabezado
  const rutaLimpia = pathname.replace(/\/$/, '')
  const conMigas = !secciones.some((s) => s.a === rutaLimpia) && secciones.some((s) => rutaLimpia.startsWith(`${s.a}/`))

  // El drawer no existe desde lg: si se agranda la ventana con el menú abierto, se cierra
  useEffect(() => {
    if (esEscritorio) cerrarMenu()
  }, [esEscritorio, cerrarMenu])

  return (
    <div className="min-h-dvh bg-fondo lg:grid lg:grid-cols-[96px_minmax(0,1fr)] xl:grid-cols-[272px_minmax(0,1fr)]">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-input bg-superficie px-4 py-3 font-semibold text-primario focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>

      {/* Riel escritorio: píldora carbón que flota; al pasar el mouse (o con foco) se abre y muestra los nombres */}
      <aside className="relative z-30 hidden lg:block">
        <div className="sticky top-0 h-dvh p-4">
          <RielPanel grupos={grupos} inicio={inicio} etiquetaInicio={secciones[0]?.etiqueta ?? 'inicio'} alSalir={cerrarSesion} />
        </div>
      </aside>

      {/* Barra superior móvil */}
      <header className="sobre-oscuro sticky top-0 z-30 flex h-14 items-center gap-2 bg-tinta px-2 text-white lg:hidden">
        <button
          type="button"
          className="grid size-tactil shrink-0 place-items-center rounded-input hover:bg-tinta-2"
          aria-label="Abrir menú"
          aria-haspopup="dialog"
          aria-expanded={menuAbierto}
          onClick={alternarMenu}
        >
          <Menu aria-hidden="true" size={24} strokeWidth={2} />
        </button>
        <Link
          to={inicio}
          aria-label={`+Viajes, ir a ${secciones[0]?.etiqueta ?? 'inicio'}`}
          className="mr-auto inline-flex min-h-tactil items-center rounded-input"
        >
          <Logo />
        </Link>
        <span
          aria-label={nombre}
          role="img"
          className="mr-1 grid size-9 shrink-0 place-items-center rounded-full bg-tinta-2 text-xs font-semibold"
        >
          {iniciales(nombre)}
        </span>
      </header>

      {/* Drawer móvil */}
      <dialog
        {...propsDialogo}
        aria-label={etiquetaMenu}
        onClick={(e) => {
          if (e.target === e.currentTarget) cerrarMenu()
        }}
        className="sobre-oscuro fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[300px] max-w-[calc(100%-48px)] flex-col bg-tinta p-0 text-sobre-oscuro open:flex lg:hidden"
      >
        {menuAbierto && (
          <>
            <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-5">
              <Logo />
              <button
                type="button"
                className="grid size-tactil place-items-center rounded-input text-white hover:bg-tinta-2"
                aria-label="Cerrar menú"
                onClick={cerrarMenu}
              >
                <X aria-hidden="true" size={24} strokeWidth={2} />
              </button>
            </div>
            <NavegacionPanel grupos={grupos} inicio={inicio} alNavegar={cerrarMenu} />
            <PieUsuario nombre={nombre} alSalir={cerrarSesion} />
          </>
        )}
      </dialog>

      <div className="flex min-w-0 flex-col">
        {/* Barra superior escritorio */}
        <header className="hidden h-[76px] shrink-0 items-center gap-3 px-8 pt-4 lg:flex">
          <MigasPanel titulo={titulo} secciones={secciones} />
          <IndicadorConexion posicion="enLinea" />
          {accionPrincipal && !pathname.startsWith(accionPrincipal.a) && (
            <BotonEnlace a={accionPrincipal.a} tamano="normal" icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />}>
              {accionPrincipal.etiqueta}
            </BotonEnlace>
          )}
          <span className="flex items-center gap-2.5 pl-2 text-sm font-semibold">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-tinta text-xs font-semibold text-white">
              {iniciales(nombre)}
            </span>
            <span className="max-w-40 truncate">{nombre}</span>
          </span>
        </header>

        <main
          id="contenido"
          tabIndex={-1}
          className={cn(
            'w-full flex-1 outline-hidden lg:pb-0',
            flujo && 'pb-[calc(var(--spacing-barra)+24px+env(safe-area-inset-bottom))]',
            conNav && 'pb-[calc(var(--spacing-nav)+24px+env(safe-area-inset-bottom))]',
          )}
        >
          <div className={cn('mx-auto w-full max-w-[1600px] p-4 md:p-6 lg:px-8 lg:pt-4 lg:pb-8', conMigas && 'lg:[&_[data-volver]]:hidden')}>
            <Outlet />
          </div>
        </main>
      </div>

      {conNav && <NavInferior enlaces={navInferior} etiqueta="Navegación del despacho" />}
      <IndicadorConexion posicion="flotante" sobre={sobre} className="lg:hidden" />
      <ContenedorNotificaciones sobre={sobre} />
    </div>
  )
}

/**
 * Migas de la barra superior (escritorio). En secciones de primer nivel no repite el H1:
 * solo aparecen en pantallas anidadas ("Despacho / Nuevo viaje"); el padre es la sección más larga que
 * contiene la ruta.
 */
function MigasPanel({ titulo: tituloRuta, secciones }: { titulo: string; secciones: readonly SeccionPanel[] }) {
  const { pathname, search } = useLocation()
  // El formulario de viaje sirve para crear, editar y duplicar: la miga dice cuál
  const consulta = new URLSearchParams(search)
  const titulo = consulta.has('editar') ? 'Editar viaje' : consulta.has('duplicar') ? 'Duplicar viaje' : tituloRuta
  const ruta = pathname.replace(/\/$/, '')
  const padre = secciones.some((s) => s.a === ruta)
    ? undefined
    : secciones.filter((s) => ruta.startsWith(`${s.a}/`)).sort((a, b) => b.a.length - a.a.length)[0]
  if (!padre) return <div className="flex-1" />
  return (
    <nav aria-label="Migas de pan" className="min-w-0 flex-1">
      <ol className="flex items-center gap-1 text-sm">
        <li>
          <Link
            to={padre.a}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-borde bg-superficie pr-4 pl-3 font-semibold text-texto shadow-tarjeta transition-colors hover:bg-segmento"
          >
            <ArrowLeft aria-hidden="true" size={18} strokeWidth={2} />
            {padre.etiqueta}
          </Link>
        </li>
        <li aria-hidden="true" className="text-texto-2">
          <ChevronRight size={16} strokeWidth={2} />
        </li>
        <li aria-current="page" className="truncate px-2 font-semibold text-texto">
          {titulo}
        </li>
      </ol>
    </nav>
  )
}

/** Riel de escritorio: 64 px con iconos; se abre a 240 px sobre el contenido al pasar el mouse o con foco. */
function RielPanel({
  grupos,
  inicio,
  etiquetaInicio,
  alSalir,
}: {
  grupos: readonly GrupoPanel[]
  inicio: string
  etiquetaInicio: string
  alSalir: () => void
}) {
  const etiquetaRiel =
    'whitespace-nowrap opacity-0 transition-opacity duration-150 group-hover/riel:opacity-100 group-has-[:focus-visible]/riel:opacity-100 xl:opacity-100'
  return (
    <div className="sobre-oscuro group/riel flex max-h-full w-16 flex-col overflow-hidden rounded-[32px] bg-tinta py-3 text-sobre-oscuro-2 shadow-[0_24px_48px_-24px_rgb(22_23_27/0.6)] transition-[width] duration-200 ease-out hover:w-60 has-[:focus-visible]:w-60 xl:w-60">
      <Link
        to={inicio}
        aria-label={`+Viajes, ir a ${etiquetaInicio}`}
        className="mx-2 mb-1 flex h-12 shrink-0 items-center gap-3 rounded-full px-[6px]"
      >
        <Logo soloIcono />
        <span className={cn('font-titulo text-lg font-bold tracking-tight text-white', etiquetaRiel)}>
          <span className="text-logo-mas">+</span>Viajes
        </span>
      </Link>
      <nav aria-label="Secciones del panel" className="sin-barra min-h-0 flex-1 overflow-y-auto px-2">
        {grupos.map((grupo, i) => (
          <div key={grupo.titulo ?? i} className={cn(i > 0 && 'mt-1 border-t border-tinta-2 pt-1')}>
            {grupo.titulo && (
              <p id={`grupo-riel-${i}`} className="sr-only xl:not-sr-only xl:block xl:px-3 xl:pt-0.5 xl:pb-0.5 xl:text-xs xl:font-medium xl:text-sobre-oscuro-2">
                {grupo.titulo}
              </p>
            )}
            <ul aria-labelledby={grupo.titulo ? `grupo-riel-${i}` : undefined} className="flex flex-col gap-0.5">
              {grupo.secciones.map(({ a, etiqueta, Icono, contador, descripcionContador }) => {
                const conContador = contador !== undefined && contador > 0
                return (
                  <li key={a}>
                    <NavLink
                      to={a}
                      end={a === inicio}
                      aria-label={conContador ? `${etiqueta}, ${contador} ${descripcionContador ?? ''}`.trim() : undefined}
                      className={({ isActive }) =>
                        cn(
                          'relative flex h-10 items-center gap-3 rounded-full px-3 text-sm font-medium transition-colors',
                          isActive ? 'bg-white font-semibold text-tinta' : 'hover:bg-tinta-2 hover:text-white',
                        )
                      }
                    >
                      <Icono aria-hidden="true" size={20} strokeWidth={1.9} className="shrink-0" />
                      <span className={cn('min-w-0 flex-1 truncate', etiquetaRiel)}>{etiqueta}</span>
                      {conContador && (
                        <span
                          aria-hidden="true"
                          className="cifras absolute top-0.5 left-6 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-logo-mas px-1 text-[11px] font-bold text-tinta ring-2 ring-tinta xl:static xl:ml-auto xl:ring-0"
                        >
                          {contador > 99 ? '99+' : contador}
                        </span>
                      )}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div aria-hidden="true" className="mx-4 mt-2 border-t border-tinta-2" />
      <button
        type="button"
        onClick={alSalir}
        className="mx-2 mt-2 flex h-10 shrink-0 items-center gap-3 rounded-full px-3 text-sm font-medium hover:bg-tinta-2 hover:text-white"
      >
        <LogOut aria-hidden="true" size={20} strokeWidth={1.9} className="shrink-0" />
        <span className={etiquetaRiel}>Cerrar sesión</span>
      </button>
    </div>
  )
}

function NavegacionPanel({
  grupos,
  inicio,
  alNavegar,
}: {
  grupos: readonly GrupoPanel[]
  inicio: string
  alNavegar?: () => void
}) {
  return (
    <nav aria-label="Secciones del panel" className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
      {grupos.map((grupo, i) => (
        <div key={grupo.titulo ?? i} className={cn(i > 0 && 'mt-2')}>
          {grupo.titulo && (
            <p id={`grupo-panel-${i}`} className="px-3 pb-1 text-xs font-semibold tracking-wide text-sobre-oscuro-2 uppercase">
              {grupo.titulo}
            </p>
          )}
          <ul aria-labelledby={grupo.titulo ? `grupo-panel-${i}` : undefined} className="flex flex-col gap-1">
            {grupo.secciones.map(({ a, etiqueta, Icono, contador, descripcionContador }) => {
              const conContador = contador !== undefined && contador > 0
              return (
                <li key={a}>
                  <NavLink
                    to={a}
                    end={a === inicio}
                    onClick={alNavegar}
                    aria-label={conContador ? `${etiqueta}, ${contador} ${descripcionContador ?? ''}`.trim() : undefined}
                    className={({ isActive }) =>
                      cn(
                        'relative flex h-tactil items-center gap-3 rounded-full px-4 text-sm',
                        isActive ? 'bg-white font-semibold text-tinta' : 'font-medium hover:bg-tinta-2 hover:text-white',
                      )
                    }
                  >
                    <Icono aria-hidden="true" size={20} strokeWidth={2} />
                    <span className="min-w-0 flex-1 truncate">{etiqueta}</span>
                    {conContador && (
                      <span
                        aria-hidden="true"
                        className="cifras grid h-6 min-w-6 place-items-center rounded-full bg-logo-mas px-1.5 text-xs font-bold text-tinta"
                      >
                        {contador > 99 ? '99+' : contador}
                      </span>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function PieUsuario({ nombre, alSalir }: { nombre: string; alSalir: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-t border-tinta-2 p-4">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-tinta-2 text-sm font-semibold text-white"
      >
        {iniciales(nombre)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{nombre}</p>
        <button
          type="button"
          onClick={alSalir}
          className="-ml-1 inline-flex min-h-tactil items-center gap-1.5 rounded-input px-1 text-sm text-sobre-oscuro hover:text-white"
        >
          <LogOut aria-hidden="true" size={16} strokeWidth={2} />
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}
