import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useCallback, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Boton } from './Boton'
import { Casilla } from './Casilla'
import { FilaLista, ListaFilas } from './FilaLista'

export interface ColumnaTabla<T> {
  clave: string
  titulo: string
  celda: (fila: T) => ReactNode
  /** Cifras siempre a la derecha */
  alineacion?: 'izquierda' | 'derecha'
  ordenable?: boolean
  /**
   * 1 = visible en la tarjeta móvil. Las columnas de prioridad 1, en orden, se usan como:
   * 1ª título · 2ª subtítulo · 3ª meta (derecha) · 4ª en adelante etiquetas.
   */
  prioridad: 1 | 2 | 3
  /** Prioridad 3 que solo cabe en pantallas muy anchas (≥ 1800 px) */
  soloMuyAncho?: boolean
  /** Columna fija a la derecha en la tabla (estado): siempre visible aunque haya scroll horizontal */
  fijaDerecha?: boolean
  /** En la tarjeta móvil se apila en la meta (bajo la cifra) en vez de ir a las etiquetas */
  enMeta?: boolean
}

export interface OrdenTabla {
  clave: string
  direccion: 'asc' | 'desc'
}

export interface PaginacionTabla {
  /** Página actual, desde 1 */
  pagina: number
  tamanoPagina: number
  total: number
  alCambiar: (pagina: number) => void
}

export interface SeleccionTabla<T> {
  seleccion: ReadonlySet<string>
  alCambiar: (seleccion: Set<string>) => void
  /** Nombre accesible de la casilla de cada fila (default "Seleccionar fila {clave}") */
  etiquetaFila?: (fila: T) => string
  /** Filas que no se pueden seleccionar */
  deshabilitada?: (fila: T) => boolean
}

export interface GrupoTabla {
  /** Filas con la misma clave van juntas (en el orden de su primera aparición) */
  clave: string
  titulo: ReactNode
  /** Total del grupo a la derecha del título */
  total?: ReactNode
}

export interface TablaResponsiveProps<T> {
  columnas: readonly ColumnaTabla<T>[]
  filas: readonly T[]
  claveFila: (fila: T) => string
  /** Ruta de detalle: la primera celda es un enlace real y toda la fila navega */
  enlaceFila?: (fila: T) => string
  /** Acción al presionar la fila (si no hay enlaceFila) */
  alPresionarFila?: (fila: T) => void
  cargando?: boolean
  /** Contenido cuando no hay filas (normalmente EstadoVacio) */
  vacio?: ReactNode
  /** Se usa como <caption class="sr-only"> */
  tituloAccesible: string
  orden?: OrdenTabla
  alOrdenar?: (clave: string) => void
  paginacion?: PaginacionTabla
  /** Tarjetas móviles con título y subtítulo en hasta 2 líneas (FilaLista multilinea) */
  multilineaMovil?: boolean
  /** Casilla por fila (y "seleccionar todas"). En móvil toda la tarjeta alterna la selección */
  seleccionable?: SeleccionTabla<T>
  /** Agrupa filas con un encabezado (p. ej. por día) */
  agruparPor?: (fila: T) => GrupoTabla
  /** Nivel del encabezado de cada grupo en móvil (default 3; usa 2 si la página no tiene otro h2 antes) */
  nivelTituloGrupo?: 2 | 3
  /** Contenido libre al final: en la tabla, una fila de ancho completo en <tfoot>; en móvil, bajo la lista */
  pie?: ReactNode
  /** Fila de totales alineada con las columnas (clave de columna → contenido), en <tfoot> */
  pieCeldas?: Partial<Record<string, ReactNode>>
  /** 'planilla' = encabezado bg-primario-suave como el Excel del cliente; default 'neutro' */
  encabezadoTono?: 'neutro' | 'planilla'
  className?: string
}

const FILAS_ESQUELETO = 5

const SOMBRA_IZQ = 'shadow-[4px_0_6px_-4px_rgb(15_23_42/0.15)]'
const SOMBRA_DER = 'shadow-[-4px_0_6px_-4px_rgb(15_23_42/0.15)]'

/**
 * Bajo md: lista de FilaLista. Desde md: <table> con scroll horizontal, primera columna fija y
 * columna `fijaDerecha` opcional. Las columnas de prioridad 3 solo se muestran desde 2xl.
 */
export function TablaResponsive<T>({
  columnas,
  filas,
  claveFila,
  enlaceFila,
  alPresionarFila,
  cargando,
  vacio,
  tituloAccesible,
  orden,
  alOrdenar,
  paginacion,
  multilineaMovil,
  seleccionable,
  agruparPor,
  nivelTituloGrupo = 3,
  pie,
  pieCeldas,
  encabezadoTono = 'neutro',
  className,
}: TablaResponsiveProps<T>) {
  const navegar = useNavigate()
  const [conScroll, setConScroll] = useState(false)
  const [hayMasDerecha, setHayMasDerecha] = useState(false)
  const prioritarias = columnas.filter((c) => c.prioridad === 1 && !c.enMeta)
  const colsMeta = columnas.filter((c) => c.prioridad === 1 && c.enMeta)
  const [colTitulo, colSubtitulo, colMeta, ...colEtiquetas] = prioritarias

  const medirScroll = useCallback((el: HTMLElement) => {
    setConScroll(el.scrollLeft > 0)
    setHayMasDerecha(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [])

  // Recalcula las sombras de las columnas fijas cuando cambia el ancho del contenedor o de la tabla
  const refContenedor = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return
      medirScroll(el)
      if (typeof ResizeObserver === 'undefined') return
      const observador = new ResizeObserver(() => medirScroll(el))
      observador.observe(el)
      if (el.firstElementChild) observador.observe(el.firstElementChild)
      return () => observador.disconnect()
    },
    [medirScroll],
  )

  function metaMovil(fila: T): ReactNode {
    if (colsMeta.length === 0) return colMeta?.celda(fila)
    return (
      <span className="flex flex-col items-end gap-1">
        {colMeta?.celda(fila)}
        {colsMeta.map((c) => (
          <span key={c.clave}>{c.celda(fila)}</span>
        ))}
      </span>
    )
  }

  function etiquetasMovil(fila: T): ReactNode {
    const contenidos = colEtiquetas
      .map((c) => ({ clave: c.clave, contenido: c.celda(fila) }))
      .filter((e) => e.contenido !== null && e.contenido !== undefined && e.contenido !== false && e.contenido !== '')
    return contenidos.length > 0 ? contenidos.map((e) => <span key={e.clave}>{e.contenido}</span>) : undefined
  }

  const clasesColumna = (col: ColumnaTabla<T>) =>
    cn(col.prioridad === 3 && (col.soloMuyAncho ? 'hidden min-[1800px]:table-cell' : 'hidden 2xl:table-cell'), col.fijaDerecha && cn('sticky right-0', hayMasDerecha && SOMBRA_DER))

  function presionarFila(fila: T) {
    if (enlaceFila) navegar(enlaceFila(fila))
    else if (alPresionarFila) alPresionarFila(fila)
    else alternarFila(fila)
  }
  const clicable = !!enlaceFila || !!alPresionarFila || !!seleccionable

  const fondoEncabezado = encabezadoTono === 'planilla' ? 'bg-primario-suave' : 'bg-fondo'
  const grupos = agruparFilas(filas, agruparPor)

  const seleccionables = seleccionable ? filas.filter((f) => !seleccionable.deshabilitada?.(f)) : []
  const marcadas = seleccionable ? seleccionables.filter((f) => seleccionable.seleccion.has(claveFila(f))).length : 0
  const todas = seleccionables.length > 0 && marcadas === seleccionables.length

  function alternarFila(fila: T, marcar?: boolean) {
    if (!seleccionable || seleccionable.deshabilitada?.(fila)) return
    const clave = claveFila(fila)
    const nueva = new Set(seleccionable.seleccion)
    if (marcar ?? !nueva.has(clave)) nueva.add(clave)
    else nueva.delete(clave)
    seleccionable.alCambiar(nueva)
  }

  function alternarTodas(marcar: boolean) {
    if (!seleccionable) return
    const nueva = new Set(seleccionable.seleccion)
    for (const f of seleccionables) {
      if (marcar) nueva.add(claveFila(f))
      else nueva.delete(claveFila(f))
    }
    seleccionable.alCambiar(nueva)
  }

  const etiquetaFila = (fila: T) => seleccionable?.etiquetaFila?.(fila) ?? `Seleccionar fila ${claveFila(fila)}`

  function casillaFila(fila: T) {
    if (!seleccionable) return null
    return (
      <span onClick={(e) => e.stopPropagation()} className="-my-2 -ml-3 inline-flex align-middle">
        <Casilla
          etiqueta={etiquetaFila(fila)}
          etiquetaOculta
          marcada={seleccionable.seleccion.has(claveFila(fila))}
          deshabilitada={seleccionable.deshabilitada?.(fila)}
          alCambiar={(m) => alternarFila(fila, m)}
        />
      </span>
    )
  }

  const casillaTodas = seleccionable ? (
    <Casilla
      etiqueta="Seleccionar todas"
      marcada={todas}
      indeterminada={marcadas > 0 && !todas}
      deshabilitada={seleccionables.length === 0}
      alCambiar={() => alternarTodas(!todas)}
    />
  ) : null

  if (!cargando && filas.length === 0) {
    return (
      <div className={cn('rounded-tarjeta bg-superficie shadow-tarjeta', className)}>
        {vacio ?? <p className="p-6 text-center text-sm text-texto-2">No hay registros para mostrar.</p>}
      </div>
    )
  }

  function filaMovil(fila: T) {
    if (seleccionable) {
      const etiquetas = etiquetasMovil(fila)
      const meta = metaMovil(fila)
      return (
        <li key={claveFila(fila)} className="min-w-0">
          <Casilla
            className="min-h-16 w-full gap-3 px-4 py-2 hover:bg-fondo"
            marcada={seleccionable.seleccion.has(claveFila(fila))}
            deshabilitada={seleccionable.deshabilitada?.(fila)}
            alCambiar={(m) => alternarFila(fila, m)}
            etiqueta={
              <span className="flex w-full items-center gap-3">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cn(multilineaMovil ? 'line-clamp-2' : 'truncate', 'font-semibold text-texto')}>
                    {colTitulo?.celda(fila) ?? ''}
                  </span>
                  {colSubtitulo && (
                    <span className={cn(multilineaMovil ? 'line-clamp-2' : 'truncate', 'text-sm text-texto-2')}>
                      {colSubtitulo.celda(fila)}
                    </span>
                  )}
                  {etiquetas && <span className="mt-1 flex flex-wrap gap-1.5">{etiquetas}</span>}
                </span>
                {meta && <span className="shrink-0 text-right">{meta}</span>}
              </span>
            }
          />
        </li>
      )
    }
    return (
      <FilaLista
        key={claveFila(fila)}
        titulo={colTitulo?.celda(fila) ?? ''}
        subtitulo={colSubtitulo?.celda(fila)}
        meta={metaMovil(fila)}
        etiquetas={etiquetasMovil(fila)}
        multilinea={multilineaMovil}
        a={enlaceFila?.(fila)}
        alPresionar={!enlaceFila && alPresionarFila ? () => alPresionarFila(fila) : undefined}
      />
    )
  }

  function filaTabla(fila: T) {
    const marcada = seleccionable?.seleccion.has(claveFila(fila)) ?? false
    return (
      <tr
        key={claveFila(fila)}
        onClick={clicable ? () => presionarFila(fila) : undefined}
        className={cn(
          'group h-14 border-t border-borde',
          clicable && 'cursor-pointer hover:bg-fondo',
          marcada && 'bg-primario-suave',
        )}
      >
        {columnas.map((col, i) => {
          const contenido = col.celda(fila)
          return (
            <td
              key={col.clave}
              className={cn(
                'whitespace-nowrap px-3 first:pl-4 last:pr-4',
                col.alineacion === 'derecha' && 'text-right tabular-nums',
                i === 0 && 'sticky left-0 bg-superficie font-semibold',
                i === 0 && marcada && 'bg-primario-suave',
                i === 0 && conScroll && SOMBRA_IZQ,
                clasesColumna(col),
                col.fijaDerecha && (marcada ? 'bg-primario-suave' : 'bg-superficie'),
                (i === 0 || col.fijaDerecha) && clicable && 'group-hover:bg-fondo',
              )}
            >
              <span className={cn(i === 0 && seleccionable && 'inline-flex items-center gap-3')}>
              {i === 0 && casillaFila(fila)}
              {i === 0 && enlaceFila ? (
                <Link to={enlaceFila(fila)} onClick={(e) => e.stopPropagation()} className="rounded-sm hover:underline">
                  {contenido}
                </Link>
              ) : i === 0 && alPresionarFila ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    alPresionarFila(fila)
                  }}
                  className="rounded-sm text-left font-semibold hover:underline"
                >
                  {contenido}
                </button>
              ) : (
                contenido
              )}
              </span>
            </td>
          )
        })}
      </tr>
    )
  }

  const hayPie = pie !== undefined && pie !== null && pie !== false
  const piePorColumnas = !!pieCeldas && columnas.some((c) => pieCeldas[c.clave] !== undefined)

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* Móvil: tarjetas */}
      <div className="flex flex-col gap-3 md:hidden">
        {cargando ? (
          <ListaFilas aria-label={`${tituloAccesible} (cargando)`}>
            {Array.from({ length: FILAS_ESQUELETO }, (_, i) => (
              <li key={i} className="flex min-h-16 flex-col justify-center gap-2 p-4">
                <span className="h-4 w-2/3 rounded bg-segmento motion-safe:animate-pulse" />
                <span className="h-3 w-1/3 rounded bg-segmento motion-safe:animate-pulse" />
              </li>
            ))}
          </ListaFilas>
        ) : (
          <>
            {casillaTodas && <div className="px-4">{casillaTodas}</div>}
            {grupos ? (
              grupos.map((g) => (
                <section key={g.clave} className="flex flex-col gap-2">
                  <TituloGrupo
                    nivel={nivelTituloGrupo}
                    className="flex items-baseline justify-between gap-3 px-1 font-sans text-sm font-semibold text-etiqueta"
                  >
                    <span>{g.titulo}</span>
                    {g.total !== undefined && <span className="cifras">{g.total}</span>}
                  </TituloGrupo>
                  <ListaFilas aria-label={tituloAccesible}>{g.filas.map(filaMovil)}</ListaFilas>
                </section>
              ))
            ) : (
              <ListaFilas aria-label={tituloAccesible}>{filas.map(filaMovil)}</ListaFilas>
            )}
            {hayPie ? (
              <div className="rounded-tarjeta bg-superficie shadow-tarjeta p-4">{pie}</div>
            ) : piePorColumnas ? (
              <dl className="flex flex-col gap-1 rounded-tarjeta bg-superficie shadow-tarjeta p-4 text-sm">
                {columnas
                  .filter((c) => pieCeldas?.[c.clave] !== undefined)
                  .map((c) => (
                    <div key={c.clave} className="flex justify-between gap-3">
                      <dt className="text-texto-2">{c.titulo}</dt>
                      <dd className="cifras font-semibold">{pieCeldas?.[c.clave]}</dd>
                    </div>
                  ))}
              </dl>
            ) : null}
          </>
        )}
      </div>

      {/* Desde md: tabla */}
      <div
        ref={refContenedor}
        data-tabla-contenedor=""
        className="relative hidden overflow-x-auto rounded-tarjeta bg-superficie shadow-tarjeta md:block"
        onScroll={(e) => medirScroll(e.currentTarget)}
      >
        <table className="w-full border-collapse text-sm" aria-busy={cargando || undefined}>
          <caption className="sr-only">{tituloAccesible}</caption>
          <thead>
            <tr
              className={cn(
                'h-10 text-xs font-semibold',
                fondoEncabezado,
                encabezadoTono === 'planilla' ? 'text-etiqueta' : 'text-texto-2',
              )}
            >
              {columnas.map((col, i) => {
                const activa = orden?.clave === col.clave
                const ariaSort = col.ordenable
                  ? activa
                    ? orden.direccion === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                  : undefined
                const IconoOrden = activa ? (orden.direccion === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
                return (
                  <th
                    key={col.clave}
                    scope="col"
                    aria-sort={ariaSort}
                    className={cn(
                      'whitespace-nowrap px-3 font-semibold first:pl-4 last:pr-4',
                      col.alineacion === 'derecha' ? 'text-right' : 'text-left',
                      i === 0 && cn('sticky left-0 z-10', fondoEncabezado),
                      i === 0 && conScroll && SOMBRA_IZQ,
                      clasesColumna(col),
                      col.fijaDerecha && cn('z-10', fondoEncabezado),
                    )}
                  >
                    {i === 0 && seleccionable && (
                      <span className="-my-2 -ml-3 inline-flex align-middle">
                        <Casilla
                          etiqueta="Seleccionar todas"
                          etiquetaOculta
                          marcada={todas}
                          indeterminada={marcadas > 0 && !todas}
                          deshabilitada={seleccionables.length === 0}
                          alCambiar={() => alternarTodas(!todas)}
                        />
                      </span>
                    )}
                    {col.ordenable && alOrdenar ? (
                      <button
                        type="button"
                        onClick={() => alOrdenar(col.clave)}
                        className={cn(
                          'inline-flex min-h-tactil items-center gap-1 rounded-input font-semibold hover:text-texto',
                          col.alineacion === 'derecha' && 'flex-row-reverse',
                        )}
                      >
                        {col.titulo}
                        <IconoOrden aria-hidden="true" size={14} strokeWidth={2} />
                      </button>
                    ) : (
                      col.titulo
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          {cargando ? (
            <tbody>
              {Array.from({ length: FILAS_ESQUELETO }, (_, i) => (
                <tr key={i} className="h-14 border-t border-borde">
                  {columnas.map((col) => (
                    <td key={col.clave} className={cn('px-3 first:pl-4 last:pr-4', clasesColumna(col), col.fijaDerecha && 'bg-superficie')}>
                      <span className="block h-4 w-full max-w-32 rounded bg-segmento motion-safe:animate-pulse" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ) : grupos ? (
            grupos.map((g) => (
              <tbody key={g.clave}>
                <tr className="h-10 border-t border-borde bg-fondo">
                  <th scope="rowgroup" colSpan={columnas.length} className="px-4 text-left text-sm font-semibold text-etiqueta">
                    <span className="sticky left-4 flex items-baseline justify-between gap-6">
                      <span>{g.titulo}</span>
                      {g.total !== undefined && <span className="cifras">{g.total}</span>}
                    </span>
                  </th>
                </tr>
                {g.filas.map(filaTabla)}
              </tbody>
            ))
          ) : (
            <tbody>{filas.map(filaTabla)}</tbody>
          )}
          {!cargando && (piePorColumnas || hayPie) && (
            <tfoot>
              {piePorColumnas && (
                <tr className="h-12 border-t-2 border-borde-input font-semibold">
                  {columnas.map((col, i) => (
                    <td
                      key={col.clave}
                      className={cn(
                        'whitespace-nowrap px-3 first:pl-4 last:pr-4',
                        col.alineacion === 'derecha' && 'cifras text-right',
                        i === 0 && 'sticky left-0 bg-superficie',
                        i === 0 && conScroll && SOMBRA_IZQ,
                        clasesColumna(col),
                        col.fijaDerecha && 'bg-superficie',
                      )}
                    >
                      {pieCeldas?.[col.clave]}
                    </td>
                  ))}
                </tr>
              )}
              {hayPie && (
                <tr className="border-t border-borde">
                  <td colSpan={columnas.length} className="px-4 py-3">
                    {pie}
                  </td>
                </tr>
              )}
            </tfoot>
          )}
        </table>
      </div>

      {paginacion && <Paginacion {...paginacion} />}
    </div>
  )
}

interface GrupoConFilas<T> extends GrupoTabla {
  filas: T[]
}

function agruparFilas<T>(filas: readonly T[], agruparPor?: (fila: T) => GrupoTabla): GrupoConFilas<T>[] | null {
  if (!agruparPor) return null
  const mapa = new Map<string, GrupoConFilas<T>>()
  for (const fila of filas) {
    const g = agruparPor(fila)
    const previo = mapa.get(g.clave)
    if (previo) previo.filas.push(fila)
    else mapa.set(g.clave, { ...g, filas: [fila] })
  }
  return [...mapa.values()]
}

function Paginacion({ pagina, tamanoPagina, total, alCambiar }: PaginacionTabla) {
  const desde = total === 0 ? 0 : (pagina - 1) * tamanoPagina + 1
  const hasta = Math.min(total, pagina * tamanoPagina)
  const ultima = Math.max(1, Math.ceil(total / tamanoPagina))
  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-texto-2 tabular-nums">
        Mostrando {desde}–{hasta} de {total}
      </p>
      <div className="flex gap-2">
        <Boton variante="secundario" tamano="normal" disabled={pagina <= 1} onClick={() => alCambiar(pagina - 1)}>
          Anterior
        </Boton>
        <Boton variante="secundario" tamano="normal" disabled={pagina >= ultima} onClick={() => alCambiar(pagina + 1)}>
          Siguiente
        </Boton>
      </div>
    </nav>
  )
}

function TituloGrupo({ nivel, className, children }: { nivel: 2 | 3; className: string; children: ReactNode }) {
  return nivel === 2 ? <h2 className={className}>{children}</h2> : <h3 className={className}>{children}</h3>
}
