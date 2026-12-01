import {
  BadgeDollarSign,
  Building2,
  Car,
  ChartColumn,
  FileSpreadsheet,
  Fuel,
  HandCoins,
  LayoutGrid,
  Route,
  Settings,
  Users,
} from 'lucide-react'
import { useMemo } from 'react'
import { useCargas, useViajes } from '@/datos/consultas'
import { desplazarFechaIso, hoyIso, periodoActual } from '@/lib/periodo'
import { LayoutPanel, type GrupoPanel } from './LayoutPanel'

/** Badges del menú: viajes sin completar de días anteriores y cargas del mes con documento faltante. */
function useContadoresAdmin() {
  const hoy = hoyIso()
  const atrasados = useViajes({ hasta: desplazarFechaIso(hoy, -1), estado: ['programado', 'en_curso'] })
  const cargas = useCargas({ periodo: periodoActual() })
  return {
    viajes: atrasados?.length ?? 0,
    combustible: cargas?.filter((c) => c.estado_documentos !== 'completa').length ?? 0,
  }
}

/** Layout del administrador: sidebar tinta agrupado en Operación / Dinero / Ajustes (spec UX §2.3). */
export function LayoutAdmin() {
  const { viajes, combustible } = useContadoresAdmin()
  const grupos = useMemo<readonly GrupoPanel[]>(
    () => [
      { secciones: [{ a: '/admin', etiqueta: 'Resumen', Icono: ChartColumn }] },
      {
        titulo: 'Operación',
        secciones: [
          { a: '/admin/despacho', etiqueta: 'Despacho', Icono: LayoutGrid },
          {
            a: '/admin/viajes',
            etiqueta: 'Viajes',
            Icono: Route,
            contador: viajes,
            descripcionContador: viajes === 1 ? 'viaje sin completar' : 'viajes sin completar',
          },
        ],
      },
      {
        titulo: 'Dinero',
        secciones: [
          { a: '/admin/facturacion', etiqueta: 'Cobros por empresa', Icono: Building2 },
          { a: '/admin/pagos', etiqueta: 'Pagos recibidos', Icono: HandCoins },
          { a: '/admin/liquidaciones', etiqueta: 'Liquidaciones', Icono: FileSpreadsheet },
          {
            a: '/admin/combustible',
            etiqueta: 'Combustible',
            Icono: Fuel,
            contador: combustible,
            descripcionContador: combustible === 1 ? 'carga con documento faltante' : 'cargas con documento faltante',
          },
        ],
      },
      {
        titulo: 'Ajustes',
        secciones: [
          { a: '/admin/empresas', etiqueta: 'Empresas y tarifas', Icono: BadgeDollarSign },
          { a: '/admin/vehiculos', etiqueta: 'Vehículos', Icono: Car },
          { a: '/admin/usuarios', etiqueta: 'Usuarios', Icono: Users },
          { a: '/admin/configuracion', etiqueta: 'Configuración', Icono: Settings },
        ],
      },
    ],
    [viajes, combustible],
  )
  return <LayoutPanel grupos={grupos} nombrePorDefecto="Administrador" etiquetaMenu="Menú del panel" />
}
