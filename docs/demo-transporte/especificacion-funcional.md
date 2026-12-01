# +Viajes · Demo transporte de pasajeros — Especificación funcional

Fecha: 27-nov-2026. Base: el proyecto +Viajes actual (React 19 + TS 7 + Tailwind v4 + Dexie, 100 % local, PWA offline).
Objetivo: una **demo completa y navegable** que reemplace el flujo por WhatsApp + planilla Excel de una empresa de traslado de pasajeros. Las dudas de negocio se resolverán después de que el cliente vea la demo, por eso **todos los supuestos son configurables** y quedan listados en la sección 9.

> Privacidad: los datos de la semilla son **ficticios**. No usar nombres, teléfonos, patentes, cuentas bancarias, RUT ni tarifas reales de los documentos del cliente.

---

## 1. Roles

| Rol | Uso principal | Puede |
|---|---|---|
| **Administrador** | Computador (también teléfono) | Todo: configurar empresas y tarifas, usuarios, vehículos; ver y editar viajes; registrar pagos recibidos; ver combustible; generar y exportar liquidaciones. |
| **Despachador** | Computador o teléfono | Crear, editar y cancelar viajes (asignar conductor y vehículo); ver el estado de los viajes del día y próximos. |
| **Conductor** | Teléfono en terreno | Ver sus viajes asignados, completarlos (horas, km, peaje, estacionamiento, pasajeros, medio de pago), registrar viajes sin despacho, registrar cargas de combustible con 2 comprobantes, subir comprobantes de pagos recibidos. |

Cuentas demo (clave común `viajes123`, mostradas en la pantalla de ingreso como hoy):
- admin@demo.cl — Administradora
- despacho@demo.cl — Despachador
- conductor@demo.cl — Conductor principal (con datos de octubre y noviembre)
- conductor2@demo.cl — Conductor de apoyo

## 2. Entidades (modelo local; se mapearán a Supabase después)

- **Usuario**: id, nombre, rut, correo, telefono, rol (`admin` | `despachador` | `conductor`), activo.
- **Vehiculo**: id, patente, marca, modelo, anio, estado (`activo` | `inactivo`), conductor_habitual_id (nullable).
- **Empresa**: id, nombre, rut (nullable), contacto, telefono, tipo (`contrato` | `particular`), activa. Existe una empresa especial "PARTICULAR" (tipo particular) para viajes sin contrato.
- **Tarifa**: id, empresa_id, nombre (p. ej. "Oficina central", "1 a 4 pasajeros"), modelo (`variable` | `fija_pasajero`), activa, vigente_desde, vigente_hasta (nullable), comision_conductor_tipo (`porcentaje` | `monto`), comision_conductor_valor.
  - variable: bajada, costo_km, costo_minuto, pasajeros_min (nullable), pasajeros_max (nullable) → para variantes por cantidad de pasajeros.
  - fija_pasajero: costo_minuto_extra, minutos_incluidos, y lista **TarifaPasajero** { nombre_pasajero, monto }.
- **Viaje**: id (uuid cliente), codigo `VJ-####`, estado (`programado` | `en_curso` | `completado` | `cancelado`), origen_registro (`despacho` | `conductor`), despachador_id (nullable), conductor_id, vehiculo_id, empresa_id, tarifa_id (nullable), fecha, hora_programada, nombre_pasajero, telefono_pasajero, pasajeros (n.º), origen, destino, notas_despacho, inicio_at, fin_at, km, peaje, estacionamiento, pago_movil, valor, monto_manual (bool: el cobro se ingresó a mano), medio_pago (`efectivo` | `transferencia` | `pendiente`), estado_pago (`pendiente` | `pagado`), comentario (generado), creado_at, actualizado_at.
- **CargaCombustible**: id, vehiculo_id, conductor_id, fecha, monto (total), litros, tipo_combustible (`93` | `95` | `97` | `diesel`), estacion, **comprobante de transferencia** { foto_local, monto, fecha, numero_operacion }, **boleta** { foto_local, rut_emisor, neto, iva, total, litros, tipo, patente, fecha }, creado_at. Estado derivado: completa (ambos documentos) / falta boleta / falta comprobante.
- **PagoRecibido**: id, empresa_id (nullable), viaje_ids (lista; uno o varios viajes), monto, fecha, origen (banco/persona), numero_operacion, comprobante_local (foto), registrado_por, creado_at.
- **Liquidacion**: id, conductor_id, anio, mes, total_servicios, comision_empresa, pago_conductor, combustible_total, total_descuentos, pendiente, estado (`borrador` | `cerrada`), cerrada_at. Se calcula en vivo mientras está en borrador y se congela al cerrar.
- **Configuracion**: comision_empresa_pct (10), comision_conductor_pct_defecto (20), redondeo (`entero`), formato_excel (`chile`).
- Fotos (Blob) y outbox: igual que hoy (Dexie + cola de sincronización simulada).

## 3. Reglas de cálculo (motor puro en `src/lib/`, con tests)

1. **Minutos del viaje** = minutos entre inicio_at y fin_at (cruza medianoche correctamente; fin < inicio en hora → día siguiente).
2. **Tarifa variable**: `Pago Móvil = bajada + km × costo_km + minutos × costo_minuto + peaje + estacionamiento`, redondeado a entero.
3. **Tarifa fija por pasajero**: `Pago Móvil = monto_del_pasajero + max(0, minutos − minutos_incluidos) × costo_minuto_extra + peaje + estacionamiento`. Si el pasajero no está en la lista, el cobro es manual.
4. **Elección de tarifa**: por empresa; si la empresa tiene variantes por pasajeros, se elige la que cubre `pasajeros`. El conductor o despachador puede cambiarla.
5. **Particular / sin tarifa**: Pago Móvil manual (montos redondos).
6. **Valor (comisión del conductor)** = `round(Pago Móvil × comision%)` según la tarifa (o el % por defecto). Si la comisión es `monto`, se usa ese monto. Se puede sobrescribir a mano (queda marcado).
7. **Comentario de pago** (automático): `"Traslado {comuna origen} a {comuna destino}"` + ` ({n} pasajeros)` si n > 1. Se puede editar.
8. **Liquidación mensual por conductor**: Total Servicios = Σ Pago Móvil de viajes completados del mes; Comisión empresa = round(Total × comision_empresa_pct); Pago Conductor = Σ Valor; Combustible = Σ monto de cargas del mes del conductor; Total Descuentos = comisión + pago conductor + combustible; **Pendiente = Total Servicios − Total Descuentos**.
   - Test de aceptación obligatorio (caso de referencia de octubre): Total 2.982.617, comisión 298.262, pago conductor 620.703, combustible 790.000 (11 cargas: 100.000, 100.000, 80.000, 80.000, 60.000 ×5, 70.000, 60.000) → descuentos 1.708.965, pendiente 1.273.652. (Solo los montos en el test, sin datos personales).
9. **Estado de pago**: un viaje pasa a `pagado` cuando se le asocia un PagoRecibido que lo cubre (o si medio_pago = efectivo al completarlo). Deshacer = quitar la asociación.
10. **Validaciones**: km ≥ 0 con 1 decimal; peaje y estacionamiento enteros ≥ 0 en CLP (no "en miles"); hora término obligatoria al completar; teléfono como texto con formato +56 9 XXXX XXXX (acepta extranjeros); un conductor puede tener solo un viaje `en_curso`; boleta: neto + IVA = total (±1); IVA = 19 % del neto (aviso, no bloqueo).

## 3.1 Ruta estimada (km automáticos)

- Al escribir origen y destino (despacho, viaje sin despacho, edición admin) se buscan direcciones y se estima la ruta:
  - **Al instante (sin red):** direcciones frecuentes, comunas de la RM y lugares típicos de traslado (aeropuerto, terminales) con coordenadas fijas.
  - **Demo recomendada (`VITE_GEOAPIFY_API_KEY`):** Geoapify, datos OpenStreetMap en servidores rápidos; plan gratis de 3.000 consultas/día, sin tarjeta, uso comercial permitido con atribución.
  - **Demo sin clave:** OpenStreetMap público, gratis y sin registro (puede tardar unos segundos). Sugerencias con **Photon** (photon.komoot.io) y distancia/tiempo por calles con **OSRM** (router.project-osrm.org, sin tráfico). Servidores públicos de uso moderado: aptos para la demo, no para producción.
  - **Producción (con `VITE_GOOGLE_MAPS_API_KEY`, luego vía backend):** Google Places Autocomplete (New) + Routes API (con tráfico).
  - **Sin conexión o dirección no encontrada en su comuna:** estimación local por comuna (nunca se calcula la ruta a un lugar de otra comuna).
- Sugerencias: direcciones frecuentes (viajes anteriores) + resultados del mapa; se guarda «Calle número, Comuna». Photon no encuentra números de calle: se busca el nombre y se conserva el número escrito.
- Se guarda en el viaje: `km_estimado`, `minutos_estimados`, `fuente_ruta` (`google` | `osm` | `simulada`). Cambiar origen/destino sin nueva estimación la borra.
- Completar viaje precarga `km` con el estimado; si el conductor lo cambia (> 0,1 km) queda como "Km corregidos a mano" en el detalle del admin.
- Seguridad: la clave queda en el navegador → restringirla en Google Cloud por referente HTTP y solo a Routes API + Places API (New). En producción (GCP), mover las llamadas al backend en Cloud Run con la clave en Secret Manager. Caché en memoria para no repetir cobros.
- Waze no tiene API pública de rutas (solo SDK para socios), por eso se usa Google.

## 4. Pantallas

### Conductor (teléfono primero; también usable en computador)
- **Ingreso** (actual, con cuentas demo nuevas).
- **Hoy** (inicio): saludo + fecha; tarjeta del vehículo del día (patente, modelo); "Próximo viaje" destacado (hora, pasajero, origen → destino, empresa) con botones **Llamar** (tel:) y **Iniciar viaje**; lista de viajes asignados de hoy (programados / en curso / completados) ; resumen del día (viajes, km, cobrado, mi comisión); acción secundaria "Registrar viaje sin despacho" y "Registrar carga de combustible".
- **Viaje en curso**: datos del pasajero y ruta, cronómetro desde inicio_at, botón llamar, botón **Terminar viaje**.
- **Completar viaje** (al terminar, o directo para viajes sin despacho): hora inicio y término (precargadas, editables), km, peaje, estacionamiento, n.º de pasajeros, empresa y tarifa (precargadas desde despacho), **tarjeta tinta con Pago Móvil y Valor calculados en vivo** con desglose (bajada, km, minutos, peaje, estacionamiento), medio de pago (efectivo / transferencia / pendiente), comentario (autogenerado), botón **Guardar viaje**. Para particular: monto manual.
- **Mis viajes** (historial): buscador, filtros (Todos, Pendiente de pago, Pagados, por empresa), agrupados por día, cada fila con monto, comisión y estado de pago.
- **Combustible**: lista de cargas del mes con estado de documentos; **Registrar carga** con 2 bloques (Comprobante de transferencia: foto + monto + fecha + n.º operación; Boleta: foto + RUT emisor + neto + IVA + total + litros + tipo + patente + fecha), autocompletar monto/litros entre bloques, total del mes.
- **Pagos recibidos**: subir comprobante (foto + monto + fecha + origen + n.º operación) y asociarlo a uno o varios viajes pendientes; lista de pagos subidos.
- **Perfil**: datos, vehículo, sincronización, cerrar sesión (actual).
- Navegación inferior: Hoy · Mis viajes · Combustible · Más (Pagos, Perfil) — o 4 destinos equivalentes.

### Despachador
- **Despacho del día**: tablero con columnas o secciones Programados / En curso / Completados (hoy), filtro por fecha y conductor; botón principal **Nuevo viaje**.
- **Nuevo / editar viaje**: fecha, hora, conductor, vehículo, empresa (y tarifa sugerida), pasajero (con autocompletar de pasajeros frecuentes y su teléfono), teléfono, n.º pasajeros, origen, destino, notas. "Duplicar viaje" para recurrentes. Cancelar viaje con motivo.
- Ve el detalle de cualquier viaje y su estado; no ve finanzas (liquidación) ni tarifas en detalle.

### Administrador (computador primero; responsive)
- **Resumen del mes**: selector de mes; KPIs: total servicios, comisión empresa, pago conductores, combustible, **pendiente a cobrar**, cobrado vs pendiente (barra apilada); gráfico diario/semanal de servicios; servicios por empresa (barras); alertas (viajes sin completar de días anteriores, cargas sin boleta o sin comprobante, viajes con cobro manual, pagos pendientes antiguos).
- **Viajes**: tabla filtrable (mes, conductor, vehículo, empresa, estado, estado de pago, búsqueda), columnas como la planilla; detalle con edición y recálculo.
- **Despacho**: mismo tablero del despachador.
- **Facturación por empresa**: por mes, cada empresa con n.º de viajes, total, pagado, pendiente; detalle de viajes de la empresa; exportar Excel por empresa.
- **Pagos recibidos**: lista, registrar pago, asociar a viajes o a empresa (asocia automáticamente los viajes pendientes de esa empresa hasta cubrir el monto, con revisión), ver comprobante.
- **Combustible**: historial con comprobantes (ver fotos), filtros por vehículo/conductor/mes, totales, estado de documentos.
- **Liquidaciones**: por conductor y mes: bloque idéntico a la planilla (Total Servicios, 10 % comisión, Pago Conductor, cada carga de combustible con su fecha, Total Descuentos, Pendiente), tabla de viajes del mes, **Exportar Excel**, **Cerrar liquidación** (congela) / reabrir.
- **Empresas y tarifas**: CRUD de empresas; por empresa, CRUD de tarifas (variable / fija por pasajero con su lista de pasajeros), activar/desactivar, **simulador** ("km, minutos, peaje → Pago Móvil y Valor").
- **Vehículos** y **Usuarios** (crear, editar, desactivar; asignar rol).
- **Configuración**: % comisión empresa, % comisión conductor por defecto, restablecer datos demo.

## 5. Excel de liquidación (mismo formato que la planilla actual)

Hoja "Viajes" con columnas en este orden: **Patente, Fecha, Nombre Cliente, Fono Cliente, Origen, Destino, Hora Inicio, Hora Término, Tag/Peaje, KM, Pago Móvil, Valor, Empresa/Particular, Medio de Pago, Comentario de Pago, Estacionamiento**; fila final con totales de Pago Móvil y Valor. Debajo (o en hoja "Liquidación"), el bloque: Total Servicios | Descuentos: 10 % comisión, Pago Conductor, "Combustible dd/mm" por cada carga, Total Descuentos | **Pendiente**. Montos como número con formato `"$"#,##0`, fechas `dd-mm-yyyy`, horas `HH:mm`. Encabezados con fondo azul claro como la planilla. Nombre: `liquidacion-<conductor>-<aaaa-mm>.xlsx`. Formato chileno por defecto (configurable a futuro).

## 6. Diseño

Se mantiene el sistema de diseño actual (tokens, componentes, layouts, accesibilidad, formatos chilenos). Colores por concepto adaptados:
- **Azul primario**: acciones y tiempo (horas, minutos, cronómetro).
- **Verde azulado (tag)**: peajes/TAG y estacionamiento.
- **Naranjo (combustible)**: combustible.
- **Tinta**: dinero (Pago Móvil, totales) en tarjetas oscuras de cálculo.
- **Éxito (verde)**: pagado / liquidación cerrada. **Alerta (ámbar)**: pago pendiente / falta documento. **Peligro**: cancelado.

## 7. Qué se elimina del +Viajes actual

Odómetro inicial/final y foto de odómetro, nivel de estanque, pausas, pórticos TAG individuales (pasa a un monto de peaje por viaje), aprobación/rechazo de viajes y su corrección, cálculo de litros × precio como única fuente (ahora monto pagado + boleta). Se reutilizan componentes, layouts, sesión, offline, exportación y capturas.

## 8. Semilla de demostración (ficticia)

- 2 conductores, 1 despachador, 1 admin; 3 vehículos ficticios (p. ej. `KTRL·21`, `PHXD·58`, `JWBT·73`).
- Empresas ficticias con la misma **estructura** del cliente: "Agroindustrial del Maipo" (2 tarifas variables: "Oficina central" y "Planta San Bernardo"), "Constructora Cordillera" (variable), "Colegio Los Aromos" (variantes 1–4 y 5–7 pasajeros), "Agroindustrial Planta Norte" (fija por pasajero con 5 pasajeros ficticios y minutos extra), y "PARTICULAR".
- Valores de tarifa del mismo orden de magnitud (bajada ~$2.000, km $650–$900, min $100–$260) pero no idénticos a los reales.
- Octubre y noviembre 2026 completos para el conductor principal (~80–90 viajes/mes, 10–11 cargas/mes, ~$3.000.000 de servicios, ~$800.000 de combustible), mezcla de empresas y particulares, aeropuerto frecuente, comunas de Santiago, viajes de madrugada y que cruzan medianoche; parte pagados, parte pendientes; algunos pagos recibidos asociados; algunas cargas con un documento faltante; viajes programados para hoy y mañana (despacho).
- Pasajeros y teléfonos claramente ficticios (+56 9 0000 xxxx no es válido: usar +56 9 1234 56xx y nombres genéricos).

## 9. Supuestos (a confirmar con el cliente después de la demo)

| # | Supuesto en la demo | Dónde se cambia |
|---|---|---|
| S1 | Valor del conductor = 20 % del Pago Móvil (incluye peaje y estacionamiento) | Tarifa / Configuración |
| S2 | Comisión empresa 10 % | Configuración |
| S3 | Liquidación por conductor y mes (incluye todos sus vehículos) | — |
| S4 | Tarifa fija por pasajero: minutos incluidos = 45, extra $230/min | Tarifa |
| S5 | Cada viaje tiene su propio cobro (no se agrupan tramos con un solo cobro) | — |
| S6 | Excel en formato chileno ($2.982.617, dd-mm-aaaa) | Configuración (futuro) |
| S7 | "Planta" se modela como empresa con tarifa fija por pasajero; los códigos RH no se modelan | — |
| S8 | Peaje y estacionamiento en pesos (no en miles) | — |
| S9 | La marca de la app sigue siendo "+Viajes" | — |
| S10 | Los km de tarifa variable se cobran con la **ruta estimada** (editable por el conductor; la corrección queda marcada). Los minutos se siguen tomando del cronómetro real | — |
