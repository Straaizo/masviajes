import { History, LoaderCircle, MapPin } from 'lucide-react'
import { useEffect, useId, useState, type FocusEvent, type KeyboardEvent, type Ref } from 'react'
import { CampoTexto } from '@/componentes/ui'
import { ATRIBUCION_DIRECCIONES, buscarDirecciones, type SugerenciaDireccion } from '@/datos/mapas'
import { cn } from '@/lib/cn'
import { esComunaRM, sugerenciasLocales } from '@/lib/rutas'
import { normalizar } from '@/lib/texto'

const MAXIMO_FRECUENTES = 4
const MAXIMO_MAPA = 5
const DEMORA_MS = 300

interface Sugerencia extends SugerenciaDireccion {
  tipo: 'frecuente' | 'local' | 'mapa'
}

export interface CampoDireccionProps {
  id: string
  etiqueta: string
  placeholder?: string
  valor: string
  alCambiar: (valor: string) => void
  /** Direcciones usadas antes (sugerencias sin conexión) */
  frecuentes: readonly string[]
  error?: string
  deshabilitado?: boolean
  enterKeyHint?: 'next' | 'done'
  ref?: Ref<HTMLInputElement>
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void
}

/** Detalle "Calle · Comuna · Usada antes" con la comuna en negrita, para distinguir Las Condes de Lo Barnechea. */
function DetalleConComuna({ detalle }: { detalle: string }) {
  const partes = detalle.split(' · ')
  return (
    <span className="line-clamp-2 text-sm text-texto-2">
      {partes.map((p, i) => (
        <span key={i}>
          {i > 0 && ' · '}
          {esComunaRM(p) ? <strong className="font-semibold text-texto">{p}</strong> : p}
        </span>
      ))}
    </span>
  )
}

/** Origen / destino con sugerencias: direcciones frecuentes y búsqueda en el mapa (OpenStreetMap en la demo, Google en producción). */
export function CampoDireccion({
  id,
  etiqueta,
  placeholder,
  valor,
  alCambiar,
  frecuentes,
  error,
  deshabilitado,
  enterKeyHint,
  ref,
  onBlur,
}: CampoDireccionProps) {
  const idLista = `${useId()}-direcciones`
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(-1)
  const [sesion, setSesion] = useState(() => crypto.randomUUID())
  const [mapa, setMapa] = useState<{ texto: string; lista: SugerenciaDireccion[] }>({ texto: '', lista: [] })
  const texto = normalizar(valor)

  useEffect(() => {
    if (!abierto || valor.trim().length < 3) return
    const control = new AbortController()
    const espera = setTimeout(() => {
      buscarDirecciones(valor, sesion, control.signal).then(
        (lista) => setMapa({ texto: valor, lista }),
        () => undefined,
      )
    }, DEMORA_MS)
    return () => {
      clearTimeout(espera)
      control.abort()
    }
  }, [valor, abierto, sesion])

  const deFrecuentes: Sugerencia[] = texto
    ? frecuentes
        .filter((f) => normalizar(f).includes(texto) && normalizar(f) !== texto)
        .slice(0, MAXIMO_FRECUENTES)
        .map((f) => {
          // "Calle 123, Comuna" → título "Calle 123", detalle "Comuna · Usada antes"
          const corte = f.lastIndexOf(',')
          const titulo = corte > 0 ? f.slice(0, corte).trim() : f
          const comuna = corte > 0 ? f.slice(corte + 1).trim() : ''
          return { direccion: f, titulo, detalle: [comuna, 'Usada antes'].filter(Boolean).join(' · '), tipo: 'frecuente' as const }
        })
    : []
  // Comunas y lugares típicos: al instante, sin esperar al mapa
  const deLocales: Sugerencia[] = sugerenciasLocales(valor)
    .filter((l) => !deFrecuentes.some((f) => normalizar(f.direccion) === normalizar(l.direccion)))
    .map((l) => ({ ...l, tipo: 'local' as const }))
  // Si lo escrito es justo una comuna o lugar ("Las Condes"), esa va primero: evita elegir sin querer
  // "Av. Las Condes 12500, Lo Barnechea" de las usadas antes
  const exacta = deLocales.filter((l) => normalizar(l.titulo) === texto || normalizar(l.direccion) === texto)
  const otrasLocales = deLocales.filter((l) => !exacta.includes(l))
  const yaMostradas = new Set([...deFrecuentes, ...deLocales].map((s) => normalizar(s.direccion)))
  const deMapa: Sugerencia[] =
    mapa.texto === valor
      ? mapa.lista
          .filter((g) => !yaMostradas.has(normalizar(g.direccion)))
          .slice(0, MAXIMO_MAPA)
          .map((g) => ({ direccion: g.direccion, titulo: g.titulo, detalle: g.detalle, tipo: 'mapa' as const }))
      : []
  const sugerencias = [...exacta, ...deFrecuentes, ...otrasLocales, ...deMapa]
  // El mapa público puede tardar unos segundos: se avisa mientras responde
  const buscando = abierto && valor.trim().length >= 3 && mapa.texto !== valor
  const visible = abierto && (sugerencias.length > 0 || buscando)

  function elegir(s: Sugerencia) {
    alCambiar(s.direccion)
    setAbierto(false)
    setActivo(-1)
    // Una búsqueda terminada cierra la sesión (Google la cobra como una sola)
    setSesion(crypto.randomUUID())
  }

  function alTeclear(e: KeyboardEvent<HTMLInputElement>) {
    if (!visible) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActivo((i) => Math.min(sugerencias.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActivo((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' && activo >= 0) {
      e.preventDefault()
      const s = sugerencias[activo]
      if (s) elegir(s)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setAbierto(false)
    }
  }

  return (
    <div className="relative">
      <CampoTexto
        id={id}
        ref={ref}
        etiqueta={etiqueta}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint={enterKeyHint}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={idLista}
        aria-activedescendant={visible && activo >= 0 ? `${idLista}-${activo}` : undefined}
        value={valor}
        error={error}
        disabled={deshabilitado}
        onChange={(e) => {
          alCambiar(e.target.value)
          setAbierto(true)
          setActivo(-1)
        }}
        onFocus={() => setAbierto(true)}
        onBlur={(e) => {
          setAbierto(false)
          onBlur?.(e)
        }}
        onKeyDown={alTeclear}
      />
      <ul
        id={idLista}
        role="listbox"
        aria-label={`Sugerencias de ${etiqueta.toLowerCase()}`}
        hidden={!visible}
        className="absolute top-[calc(100%-4px)] right-0 left-0 z-40 mt-1 max-h-80 overflow-y-auto rounded-input border border-borde bg-superficie py-1 shadow-lg"
      >
        {sugerencias.map((s, i) => {
          const Icono = s.tipo === 'frecuente' ? History : MapPin
          return (
            <li
              key={`${s.tipo}-${s.direccion}`}
              id={`${idLista}-${i}`}
              role="option"
              aria-selected={i === activo}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => elegir(s)}
              onPointerEnter={() => setActivo(i)}
              className={cn('flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2', i === activo && 'bg-primario-suave')}
            >
              <Icono aria-hidden="true" size={18} strokeWidth={2} className="shrink-0 text-texto-2" />
              <span className="flex min-w-0 flex-col">
                <span className="line-clamp-2 font-medium">{s.titulo}</span>
                {s.detalle && <DetalleConComuna detalle={s.detalle} />}
              </span>
            </li>
          )
        })}
        {buscando && (
          <li role="presentation" className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm text-texto-2">
            <LoaderCircle aria-hidden="true" size={18} strokeWidth={2} className="shrink-0 animate-spin text-primario" />
            {sugerencias.length > 0 ? 'Buscando más direcciones…' : 'Buscando direcciones…'}
          </li>
        )}
        {deMapa.length > 0 && (
          <li role="presentation" className="px-4 pt-1 pb-2 text-right text-xs text-texto-2">
            {ATRIBUCION_DIRECCIONES}
          </li>
        )}
      </ul>
    </div>
  )
}
