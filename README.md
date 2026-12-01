# +Viajes

**Gestión de traslados de pasajeros: despacho, viajes, combustible, cobros y liquidaciones en un solo lugar.**

+Viajes reemplaza el WhatsApp y la planilla Excel con los que hoy se coordina una empresa de traslados. El despachador asigna los viajes, el conductor los registra desde su teléfono y la administración ve en tiempo real cuánto se facturó, cuánto falta cobrar y cuánto le corresponde a cada conductor a fin de mes.

> **Estado:** versión de demostración. Los datos se guardan en el navegador de cada equipo y todos los nombres, patentes y montos son de ejemplo.

---

## Para quién es

| Rol | Qué hace |
|---|---|
| **Conductor** | Ve sus viajes del día en el teléfono, los inicia y termina, confirma km y peajes, registra combustible y anota los cobros a pasajeros. |
| **Despachador** | Crea, edita, duplica y cancela viajes, asigna conductor y vehículo, y ve qué conductores están libres o en viaje. No ve montos. |
| **Administrador** | Ve el resumen del mes, los cobros por empresa, los pagos, el combustible y las liquidaciones. Configura empresas, tarifas, vehículos y usuarios. |

## Funcionalidades

### Operación
- **Tablero de despacho del día** con viajes programados, en curso y completados, más los conductores **libres**, **en viaje** y **atrasados**.
- **Buscador de direcciones** con sugerencias al instante (direcciones usadas antes, comunas y lugares frecuentes) y **ruta estimada** en km y minutos.
- **Pasajeros frecuentes**, viajes duplicados para servicios recurrentes y un **historial** que registra cada cambio de conductor, fecha u hora.

### Conductor
- **Pantalla «Hoy»** con el próximo viaje, el viaje en curso y lo que lleva ganado en el día.
- **Confirmación antes de iniciar o terminar un viaje**, para evitar toques por error.
- **Kilómetros precargados** según la ruta, que se pueden corregir (queda registrado).
- **Combustible con 2 comprobantes** (pago y boleta), con alertas si falta uno.
- **Cobro en efectivo con un toque** o subida de la foto de la transferencia.
- Funciona **sin conexión** y se puede **instalar como aplicación** en el teléfono.

### Administración
- **Resumen del mes:**
  - lo que falta cobrar, incluida la deuda de meses anteriores;
  - la comparación con el mes anterior en palabras («$41 mil más que noviembre a esta fecha»);
  - los servicios de los últimos 6 meses;
  - la flota en este momento;
  - las alertas por resolver.
- **Cobros por empresa**, con las que más deben primero, y registro de pagos que se reparten solos entre los viajes pendientes.
- **Tarifas por empresa:**
  - por km (tarifa base, km y minutos) o fija por pasajero;
  - variantes según el número de pasajeros;
  - un simulador para probar el resultado.
- **Liquidación mensual por conductor**, idéntica al bloque de la planilla actual. Se puede cerrar y reabrir.
- **Exportación a Excel** con el mismo formato y las mismas 16 columnas de la planilla del cliente.

## Cómo se calcula el dinero

- **Total del viaje** = según la tarifa de la empresa (tarifa base + km + minutos + peaje + estacionamiento), o precio escrito a mano para particulares.
- **Pago al conductor** = un porcentaje del total del viaje (20 % por defecto, configurable).
- **Saldo del mes** = total de servicios − comisión de la empresa (10 %) − pago al conductor − combustible.

El cálculo de la liquidación cuadra al peso con el caso de referencia de la planilla del cliente y queda verificado con pruebas automáticas.

## Probar la demo

Requisitos: **Node.js 22 o superior**.

```bash
npm install
npm run dev
```

Abre la dirección que muestra la consola. En la pantalla de ingreso, toca una de las cuentas de **Modo demostración** para entrar. La contraseña de todas es `viajes123`.

| Cuenta | Rol |
|---|---|
| admin@demo.cl | Administradora |
| despacho@demo.cl | Despachador |
| conductor@demo.cl | Conductor principal |
| conductor2@demo.cl | Conductor de apoyo |

La demo trae el mes anterior completo, el mes actual hasta hoy y la agenda programada del resto del mes. Desde **Configuración › Restablecer datos demo** se vuelve a los datos de ejemplo.

### Mapas (opcional)

Sin configurar nada, la búsqueda de direcciones usa los servicios públicos de OpenStreetMap. Para que sea más rápida, se puede agregar una clave gratuita de [Geoapify](https://www.geoapify.com) en un archivo `.env` local, siguiendo el modelo de `.env.example`. Las claves nunca se suben al repositorio.

## Comandos útiles

| Comando | Para qué |
|---|---|
| `npm run dev` | Levanta la app en modo desarrollo. |
| `npm run build` | Genera la versión para publicar. |
| `npm run preview` | Sirve la versión publicada en local. |
| `npm test` | Ejecuta las pruebas automáticas. |
| `npm run lint` | Revisa el código. |

## Hoja de ruta

- **Ahora:** demostración publicada en Vercel para que el cliente la revise.
- **Producción:** base de datos compartida en la nube (Google Cloud), cuentas reales, búsqueda de direcciones con Google Maps y respaldo de fotos de comprobantes.
- **Por definir con el cliente:** tarifas reales de cada empresa, porcentajes de comisión y quién registra los pagos.

---

Proyecto privado. Todos los derechos reservados.
