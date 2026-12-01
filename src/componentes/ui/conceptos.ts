/** Cada concepto mantiene su color en toda la app. */
export type Concepto = 'tiempo' | 'tag' | 'combustible' | 'km' | 'neutro' | 'dinero' | 'exito' | 'alerta'

export interface ClasesConcepto {
  /** Texto/icono sobre claro */
  texto: string
  /** Fondo suave (círculos de icono, chips seleccionados) */
  suave: string
  /** Borde del mismo color */
  borde: string
  /** Fondo sólido (rieles, segmentos de gráfico) */
  solido: string
}

export const coloresConcepto: Record<Concepto, ClasesConcepto> = {
  tiempo: { texto: 'text-primario', suave: 'bg-primario-suave', borde: 'border-primario', solido: 'bg-primario' },
  tag: { texto: 'text-tag', suave: 'bg-tag-suave', borde: 'border-tag', solido: 'bg-tag' },
  combustible: {
    texto: 'text-combustible',
    suave: 'bg-combustible-suave',
    borde: 'border-combustible',
    solido: 'bg-combustible',
  },
  km: { texto: 'text-texto', suave: 'bg-segmento', borde: 'border-tinta', solido: 'bg-tinta' },
  neutro: { texto: 'text-etiqueta', suave: 'bg-segmento', borde: 'border-etiqueta', solido: 'bg-texto-2' },
  dinero: { texto: 'text-tinta', suave: 'bg-segmento', borde: 'border-tinta', solido: 'bg-tinta' },
  exito: { texto: 'text-exito', suave: 'bg-exito-suave', borde: 'border-exito', solido: 'bg-exito' },
  alerta: { texto: 'text-alerta', suave: 'bg-alerta-suave', borde: 'border-alerta', solido: 'bg-alerta' },
}

/**
 * Colores sobre superficies tinta (contraste ≥ 4,5:1): tiempo `primario-oscuro`, tag `tag-oscuro`,
 * combustible `combustible-oscuro`, éxito `exito-oscuro`, alerta/pendiente `logo-mas`; dinero/km/neutro en claro.
 */
export const coloresConceptoOscuro: Record<Concepto, Pick<ClasesConcepto, 'texto' | 'solido'>> = {
  tiempo: { texto: 'text-primario-oscuro', solido: 'bg-primario-oscuro' },
  tag: { texto: 'text-tag-oscuro', solido: 'bg-tag-oscuro' },
  combustible: { texto: 'text-combustible-oscuro', solido: 'bg-combustible-oscuro' },
  km: { texto: 'text-white', solido: 'bg-white' },
  neutro: { texto: 'text-sobre-oscuro', solido: 'bg-sobre-oscuro' },
  dinero: { texto: 'text-white', solido: 'bg-white' },
  exito: { texto: 'text-exito-oscuro', solido: 'bg-exito-oscuro' },
  alerta: { texto: 'text-logo-mas', solido: 'bg-logo-mas' },
}
