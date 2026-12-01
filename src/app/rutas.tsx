import { createBrowserRouter, redirect } from 'react-router'
import type { HandleRuta } from '@/app/handle'
import { LayoutAdmin } from '@/app/layouts/LayoutAdmin'
import { LayoutConductor } from '@/app/layouts/LayoutConductor'
import { LayoutDespacho } from '@/app/layouts/LayoutDespacho'
import { RutaProtegida } from '@/app/RutaProtegida'
import { Combustible } from '@/paginas/conductor/Combustible'
import { CompletarViaje } from '@/paginas/conductor/CompletarViaje'
import { DetalleViaje } from '@/paginas/conductor/DetalleViaje'
import { Mas } from '@/paginas/conductor/Mas'
import { Hoy } from '@/paginas/conductor/Hoy'
import { MisViajes } from '@/paginas/conductor/MisViajes'
import { NuevaCarga } from '@/paginas/conductor/NuevaCarga'
import { NuevoPago } from '@/paginas/conductor/NuevoPago'
import { NuevoViajeConductor } from '@/paginas/conductor/NuevoViajeConductor'
import { Pagos } from '@/paginas/conductor/Pagos'
import { Perfil } from '@/paginas/conductor/Perfil'
import { ViajeEnCurso } from '@/paginas/conductor/ViajeEnCurso'
import { CatalogoUi } from '@/paginas/dev/CatalogoUi'
import { EnConstruccion } from '@/paginas/EnConstruccion'
import { Ingreso } from '@/paginas/Ingreso'
import { PaginaError } from '@/paginas/PaginaError'

// Metadatos que leen los layouts (ver app/handle.ts)
const flujo = (ancho: HandleRuta['ancho'] = 'formulario'): HandleRuta => ({ flujo: true, ancho })
const titulo = (texto: string): HandleRuta => ({ titulo: texto })

// Paneles de admin y despacho (Recharts, SheetJS) se cargan solo al entrar con esos roles
type PaginasAdmin = typeof import('@/paginas/admin')
type PaginasDespacho = typeof import('@/paginas/despacho')
const admin = (nombre: keyof PaginasAdmin) => async () => ({ Component: (await import('@/paginas/admin'))[nombre] })
const despacho = (nombre: keyof PaginasDespacho) => async () => ({
  Component: (await import('@/paginas/despacho'))[nombre],
})

/** Rutas del despacho; se montan en /despacho (despachador) y en /admin/despacho (admin). */
const rutasDespacho = [
  { index: true, lazy: despacho('Tablero'), handle: titulo('Despacho del día') },
  { path: 'nuevo', lazy: despacho('FormularioViaje'), handle: titulo('Nuevo viaje') },
  { path: 'viaje/:id', lazy: despacho('DetalleDespacho'), handle: titulo('Detalle del viaje') },
]

export const rutas = createBrowserRouter([
  {
    errorElement: <PaginaError />,
    children: [
      { path: '/', loader: () => redirect('/ingreso') },
      { path: '/ingreso', element: <Ingreso /> },
      {
        path: '/app',
        element: <RutaProtegida rol="conductor" />,
        children: [
          {
            element: <LayoutConductor />,
            children: [
              { index: true, element: <Hoy /> },
              { path: 'viajes', element: <MisViajes /> },
              { path: 'viajes/nuevo', element: <NuevoViajeConductor />, handle: flujo('resumen') },
              { path: 'viajes/:id', element: <DetalleViaje />, handle: flujo('resumen') },
              { path: 'viajes/:id/en-curso', element: <ViajeEnCurso />, handle: flujo('completo') },
              { path: 'viajes/:id/completar', element: <CompletarViaje />, handle: flujo('resumen') },
              { path: 'combustible', element: <Combustible /> },
              { path: 'pagos', element: <Pagos /> },
              { path: 'perfil', element: <Perfil /> },
              { path: 'mas', element: <Mas /> },
              // Rutas antiguas (singular): se redirigen a las de la spec
              { path: 'viaje/nuevo', loader: () => redirect('/app/viajes/nuevo') },
              { path: 'viaje/:id/:accion', loader: ({ params }) => redirect(`/app/viajes/${params.id}/${params.accion}`) },
              { path: 'combustible/nueva', element: <NuevaCarga />, handle: flujo() },
              { path: 'pagos/nuevo', element: <NuevoPago />, handle: flujo() },
            ],
          },
        ],
      },
      {
        path: '/despacho',
        element: <RutaProtegida rol="despachador" />,
        children: [
          {
            element: <LayoutDespacho />,
            children: [
              ...rutasDespacho,
              { path: 'viajes', lazy: despacho('ViajesDespacho'), handle: titulo('Viajes') },
              { path: 'perfil', element: <Perfil />, handle: titulo('Perfil') },
            ],
          },
        ],
      },
      {
        path: '/admin',
        element: <RutaProtegida rol="admin" />,
        children: [
          {
            element: <LayoutAdmin />,
            children: [
              { index: true, lazy: admin('Resumen'), handle: titulo('Resumen del mes') },
              { path: 'despacho', children: rutasDespacho },
              { path: 'viajes', lazy: admin('Viajes'), handle: titulo('Viajes') },
              { path: 'viajes/:id', lazy: admin('DetalleViaje'), handle: titulo('Detalle de viaje') },
              { path: 'viajes/:id/editar', lazy: admin('DetalleViaje'), handle: titulo('Editar viaje') },
              { path: 'facturacion', lazy: admin('Facturacion'), handle: titulo('Cobros por empresa') },
              { path: 'pagos', lazy: admin('Pagos'), handle: titulo('Pagos recibidos') },
              { path: 'combustible', lazy: admin('Combustible'), handle: titulo('Combustible') },
              { path: 'liquidaciones', lazy: admin('Liquidaciones'), handle: titulo('Liquidaciones') },
              {
                path: 'liquidaciones/:conductorId/:periodo',
                lazy: admin('DetalleLiquidacion'),
                handle: titulo('Detalle de liquidación'),
              },
              { path: 'empresas', lazy: admin('Empresas'), handle: titulo('Empresas y tarifas') },
              { path: 'empresas/:id', lazy: admin('DetalleEmpresa'), handle: titulo('Detalle de empresa') },
              { path: 'vehiculos', lazy: admin('Vehiculos'), handle: titulo('Vehículos') },
              { path: 'usuarios', lazy: admin('Usuarios'), handle: titulo('Usuarios') },
              { path: 'configuracion', lazy: admin('Configuracion'), handle: titulo('Configuración') },
            ],
          },
        ],
      },
      ...(import.meta.env.DEV ? [{ path: '/dev/ui', element: <CatalogoUi /> }] : []),
      { path: '*', element: <EnConstruccion titulo="Página no encontrada" /> },
    ],
  },
])
