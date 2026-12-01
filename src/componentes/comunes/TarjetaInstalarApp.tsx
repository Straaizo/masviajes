import { Download, Share } from 'lucide-react'
import { useId, useState } from 'react'
import { Boton } from '@/componentes/ui'
import { useInstalarPwa } from '@/hooks/useInstalarPwa'
import { cn } from '@/lib/cn'

const CLAVE_DESCARTE = 'mas-viajes-instalar-descartado'
const DIAS_DESCARTE = 30

function descartadaRecientemente(): boolean {
  try {
    const valor = Number(localStorage.getItem(CLAVE_DESCARTE))
    return Number.isFinite(valor) && Date.now() - valor < DIAS_DESCARTE * 86_400_000
  } catch {
    return false
  }
}

function recordarDescarte() {
  try {
    localStorage.setItem(CLAVE_DESCARTE, String(Date.now()))
  } catch {
    // sin almacenamiento: solo se oculta en esta visita
  }
}

/** Pasos para instalar desde Safari en iPhone/iPad. */
export function PasosInstalarIos({ className }: { className?: string }) {
  return (
    <ol className={cn('flex list-decimal flex-col gap-1.5 pl-5 text-sm text-texto', className)}>
      <li>
        Toca Compartir{' '}
        <Share aria-hidden="true" size={16} strokeWidth={2} className="inline-block align-text-bottom text-primario" />{' '}
        en la barra de Safari.
      </li>
      <li>Elige «Agregar a inicio».</li>
      <li>Toca «Agregar».</li>
    </ol>
  )
}

/**
 * Tarjeta "Instala +Viajes en tu teléfono": botón nativo (Android/escritorio) o pasos (iOS).
 * Se oculta si ya está instalada, si el navegador no lo permite o si se descartó hace menos de 30 días.
 */
export function TarjetaInstalarApp({ className }: { className?: string }) {
  const { instalada, puedeInstalar, esIos, instalar } = useInstalarPwa()
  const [descartada, setDescartada] = useState(descartadaRecientemente)
  const [instalando, setInstalando] = useState(false)
  const idTitulo = useId()

  if (instalada || descartada || (!puedeInstalar && !esIos)) return null

  function descartar() {
    recordarDescarte()
    setDescartada(true)
  }

  async function alInstalar() {
    setInstalando(true)
    try {
      await instalar()
    } catch (error) {
      console.error('No se pudo instalar la aplicación', error)
    } finally {
      setInstalando(false)
    }
  }

  return (
    <section
      aria-labelledby={idTitulo}
      className={cn('rounded-tarjeta border border-borde bg-fondo p-4', className)}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-primario-suave text-primario">
          <Download size={20} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={idTitulo} className="text-base font-semibold">
            Instala +Viajes en tu teléfono
          </h3>
          {puedeInstalar ? (
            <p className="mt-1 text-sm text-texto-2">Ábrela como una app, con acceso directo y uso sin conexión.</p>
          ) : (
            <PasosInstalarIos className="mt-2" />
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        {puedeInstalar ? (
          <>
            <Boton variante="fantasma" tamano="normal" onClick={descartar}>
              Ahora no
            </Boton>
            <Boton tamano="normal" cargando={instalando} onClick={() => void alInstalar()}>
              Instalar
            </Boton>
          </>
        ) : (
          <Boton variante="secundario" tamano="normal" onClick={descartar}>
            Entendido
          </Boton>
        )}
      </div>
    </section>
  )
}
