import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { formatearCLP } from '@/lib/formato'

export interface DatoEmpresa {
  empresa: string
  monto: number
  viajes: number
  /** Enlace a la facturación de esa empresa */
  a: string
}

/**
 * "Servicios por empresa": barras horizontales en tinta (concepto dinero), una fila-enlace por empresa.
 * Barras de 8 px con extremo redondeado, cifra a la derecha en tinta de texto; tabla sr-only equivalente.
 */
export function BarrasPorEmpresa({ datos }: { datos: readonly DatoEmpresa[] }) {
  const maximo = Math.max(1, ...datos.map((d) => d.monto))
  const total = datos.reduce((s, d) => s + d.monto, 0)
  return (
    <div>
      <ul aria-hidden="true" className="flex flex-col">
        {datos.map((d) => (
          <li key={d.a}>
            <Link
              to={d.a}
              tabIndex={-1}
              className="group grid min-h-tactil grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-3 gap-y-1.5 rounded-input px-2 py-2 hover:bg-fondo"
            >
              <span className="min-w-0 truncate text-sm font-medium text-texto">{d.empresa}</span>
              <span className="cifras text-sm font-semibold text-texto">{formatearCLP(d.monto)}</span>
              <ChevronRight size={16} strokeWidth={2} className="text-texto-2 group-hover:text-texto" />
              <span className="col-span-2 flex items-center gap-2">
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-segmento">
                  <span
                    className="block h-full rounded-full bg-primario"
                    style={{ width: `${Math.max(2, (d.monto / maximo) * 100)}%` }}
                  />
                </span>
                <span className="w-10 text-right text-xs text-texto-2 tabular-nums">
                  {total > 0 ? Math.round((d.monto / total) * 100) : 0}%
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {/* Equivalente accesible: enlaces reales con el monto completo */}
      <div className="sr-only">
        <table>
          <caption>Servicios por empresa</caption>
          <thead>
            <tr>
              <th scope="col">Empresa</th>
              <th scope="col">Viajes</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {datos.map((d) => (
              <tr key={d.a}>
                <th scope="row">
                  <Link to={d.a}>{d.empresa}</Link>
                </th>
                <td>{d.viajes}</td>
                <td>{formatearCLP(d.monto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
