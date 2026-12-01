/*
 * Acciones del encabezado en páginas admin (UX 30/31):
 * móvil → botón principal a ancho completo arriba y debajo [Selector de mes flex-1][Exportar solo icono 52 px];
 * escritorio → en fila, selector con ancho mínimo para que el mes no se trunque.
 */

/** Botón principal (BotonEnlace/Boton) */
export const CLASE_ACCION_PRINCIPAL = 'max-md:order-first max-md:h-input max-md:w-full'

/** SelectorMes o SelectorPeriodo */
export const CLASE_ACCION_MES = 'max-md:h-input max-md:min-w-0 max-md:flex-1 md:w-[264px] md:flex-none'

/** BotonExportar (ya queda solo icono bajo md) */
export const CLASE_ACCION_EXPORTAR = 'max-md:size-input max-md:shrink-0'
