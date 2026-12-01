import { ArrowRight, Fuel, History, House, Menu, Plus, UserRound, Wallet } from 'lucide-react'
import { useEffect, type CSSProperties } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { useHandleRuta } from '@/app/handle'
import { ALTO_BARRA_VIAJE, BarraViajeEnCurso, useSegundosViaje } from '@/componentes/conductor'
import {
  BotonEnlace,
  ContenedorNotificaciones,
  IndicadorConexion,
  Logo,
  NavInferior,
  type EnlaceNav,
} from '@/componentes/ui'
import { useViajeEnCurso, useViajesPendientesPago, type ViajeDetallado } from '@/datos/consultas'
import { iniciarSincronizacion, useSincronizacion } from '@/datos/sincronizacion'
import { useConexion } from '@/hooks/useConexion'
import { CONSULTA_LG, useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { formatearCronometro } from '@/lib/formato'
import { useSesion } from '@/stores/sesion'

const anchos = {
  resumen: 'mx-auto w-full max-w-[1120px] px-5 py-5 lg:px-8 lg:py-8',
  formulario: 'mx-auto w-full max-w-[640px] px-5 py-5 lg:px-8 lg:py-8',
  completo: '',
} as const

/** Destinos de escritorio (barra superior): 5 enlaces, sin "Más". */
const enlacesEscritorio = [
  { a: '/app', etiqueta: 'Hoy', Icono: House, exacto: true },
  { a: '/app/viajes', etiqueta: 'Mis viajes', Icono: History, exacto: false },
  { a: '/app/combustible', etiqueta: 'Combustible', Icono: Fuel, exacto: false },
  { a: '/app/pagos', etiqueta: 'Pagos', Icono: Wallet, exacto: false },
  { a: '/app/perfil', etiqueta: 'Perfil', Icono: UserRound, exacto: false },
] as const

/**
 * Layout del conductor.
 * - < lg: NavInferior (Hoy · Mis viajes · Combustible · Más con contador de pagos pendientes),
 *   BarraViajeEnCurso fija sobre la nav si hay un viaje en curso, e IndicadorConexion flotante encima.
 * - ≥ lg: barra superior blanca (64 px) con 5 destinos, IndicadorConexion y "Registrar viaje" / "Volver al viaje · 00:23:10".
 *
 * Pantallas de flujo (`handle.flujo`): sin NavInferior ni BarraViajeEnCurso; se reserva el alto de la BarraAccionFija.
 */
export function LayoutConductor() {
  const { flujo = false, ancho = 'resumen' } = useHandleRuta()
  const enLinea = useConexion()
  const { sincronizando, error } = useSincronizacion()
  const usuario = useSesion((s) => s.usuario)
  const viajeActivo = useViajeEnCurso(usuario?.id)
  const pendientes = useViajesPendientesPago({ conductorId: usuario?.id })
  const sobre = flujo ? 'barra' : 'nav'
  const { pathname } = useLocation()
  const esEscritorio = useMediaQuery(CONSULTA_LG)
  // En Hoy el viaje en curso ya está en la tarjeta principal: la barra fija sería un duplicado
  const enHoy = pathname === '/app' || pathname === '/app/'
  const conBarraViaje = !flujo && !!viajeActivo && !enHoy

  useEffect(() => iniciarSincronizacion(), [])

  const indicadorVisible = !enLinea || sincronizando || error
  const extraBarra = conBarraViaje ? `${ALTO_BARRA_VIAJE}px` : '0px'
  const estilo = {
    '--extra-inferior': `calc(${enLinea ? '0px' : '40px'} + ${extraBarra})`,
    '--alto-indicador': `calc(${indicadorVisible ? '40px' : '0px'} + ${extraBarra})`,
  } as CSSProperties

  const cantidad = pendientes?.length ?? 0
  const enlacesMovil: readonly EnlaceNav[] = [
    { a: '/app', etiqueta: 'Hoy', Icono: House, exacto: true },
    { a: '/app/viajes', etiqueta: 'Mis viajes', Icono: History },
    { a: '/app/combustible', etiqueta: 'Combustible', Icono: Fuel },
    {
      a: '/app/mas',
      etiqueta: 'Más',
      Icono: Menu,
      activoEn: ['/app/pagos', '/app/perfil'],
      contador: cantidad,
      descripcionContador: cantidad === 1 ? 'viaje con pago pendiente' : 'viajes con pago pendiente',
    },
  ]

  return (
    <div style={estilo} className="min-h-dvh bg-fondo">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-input bg-superficie px-4 py-3 font-semibold text-primario focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <BarraSuperiorConductor viajeActivo={viajeActivo} pendientes={cantidad} conIndicador={esEscritorio} />
      <main
        id="contenido"
        tabIndex={-1}
        className={cn(
          'outline-hidden lg:pb-0',
          flujo
            ? 'pb-[calc(var(--spacing-barra)+var(--extra-inferior)+env(safe-area-inset-bottom))]'
            : 'pb-[calc(var(--spacing-nav)+var(--extra-inferior)+env(safe-area-inset-bottom))]',
        )}
      >
        <div className={anchos[ancho]}>
          <Outlet />
        </div>
      </main>
      {conBarraViaje && <BarraViajeEnCurso viaje={viajeActivo} />}
      {!flujo && <NavInferior enlaces={enlacesMovil} />}
      {/* Un solo indicador (una sola región role=status): flotante en móvil, en la barra superior desde lg */}
      {!esEscritorio && (
        <IndicadorConexion
          posicion="flotante"
          sobre={sobre}
          className={cn('lg:hidden', conBarraViaje && 'bottom-[calc(var(--spacing-nav)+56px+env(safe-area-inset-bottom)+8px)]')}
        />
      )}
      <ContenedorNotificaciones sobre={sobre} />
    </div>
  )
}

function BarraSuperiorConductor({
  viajeActivo,
  pendientes,
  conIndicador,
}: {
  viajeActivo: ViajeDetallado | null | undefined
  pendientes: number
  conIndicador: boolean
}) {
  const { pathname } = useLocation()
  // En Hoy ya están las acciones principales y dentro de un flujo de viaje el botón sería redundante
  const enFlujoViaje = /^\/app\/viajes\/(nuevo|[^/]+\/(en-curso|completar))/.test(pathname)
  const ruta = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const ocultarAccion = ruta === '/app' || enFlujoViaje

  return (
    <header className="sticky top-0 z-30 hidden h-16 border-b border-borde bg-superficie lg:block">
      <div className="mx-auto flex h-full max-w-[1120px] items-center gap-6 px-8">
        <Logo claro={false} />
        <nav aria-label="Navegación principal" className="h-full">
          <ul className="flex h-full gap-1">
            {enlacesEscritorio.map(({ a, etiqueta, Icono, exacto }) => {
              const coincide = exacto ? ruta === a : ruta === a || ruta.startsWith(`${a}/`)
              // Viaje en curso, Completar y Registrar viaje nacen en Hoy: ahí queda activo "Hoy", no "Mis viajes"
              const activo = a === '/app' ? coincide || enFlujoViaje : a === '/app/viajes' ? coincide && !enFlujoViaje : coincide
              return (
                <li key={a} className="h-full">
                  <Link
                    to={a}
                    aria-current={activo ? 'page' : undefined}
                    aria-label={a === '/app/pagos' && pendientes > 0 ? `Pagos, ${pendientes} viajes con pago pendiente` : undefined}
                    className={cn(
                      'relative flex h-full items-center gap-2 px-3 text-sm font-semibold',
                      'after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full',
                      activo ? 'text-primario after:bg-primario' : 'text-texto-2 hover:text-texto',
                    )}
                  >
                    <Icono aria-hidden="true" size={20} strokeWidth={2} />
                    {etiqueta}
                    {a === '/app/pagos' && pendientes > 0 && (
                      <span aria-hidden="true" className="cifras grid h-5 min-w-5 place-items-center rounded-full bg-logo-mas px-1 text-[11px] font-bold text-tinta">
                        {pendientes > 9 ? '9+' : pendientes}
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-4">
          {conIndicador && <IndicadorConexion posicion="enLinea" />}
          {viajeActivo !== undefined &&
            !ocultarAccion &&
            (viajeActivo ? (
              <BotonVolverViaje viaje={viajeActivo} />
            ) : (
              <BotonEnlace
                a="/app/viajes/nuevo"
                tamano="normal"
                variante="secundario"
                icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />}
              >
                Registrar viaje
              </BotonEnlace>
            ))}
        </div>
      </div>
    </header>
  )
}

function BotonVolverViaje({ viaje }: { viaje: ViajeDetallado }) {
  const segundos = useSegundosViaje(viaje)
  return (
    <BotonEnlace
      a={`/app/viajes/${viaje.id}/${viaje.fin_at ? 'completar' : 'en-curso'}`}
      tamano="normal"
      icono={<ArrowRight aria-hidden="true" size={18} strokeWidth={2} />}
    >
      {viaje.fin_at ? 'Completar viaje' : 'Volver al viaje'} · <span className="cifras">{formatearCronometro(segundos)}</span>
    </BotonEnlace>
  )
}
