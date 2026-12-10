# DevTrack Pro — Administración y Seguimiento de Proyectos de Software

Aplicación web desarrollada en **Angular 20** (TypeScript, HTML5, CSS3, Angular Router, Reactive Forms y `HttpClient`) con **Bootstrap 5**, **Chart.js** y API REST simulada con **JSON Server (`db.json`)** para garantizar persistencia de datos al recargar la página.

> Consulta el análisis completo de requerimientos, modelo de datos, decisiones técnicas y matriz de pruebas funcionales en [DOCUMENTACION.md](DOCUMENTACION.md).

---

## Características Principales

- **Administración de Proyectos (CRUD completo):** creación, consulta, edición y eliminación con validación de campos obligatorios, códigos únicos no duplicados, validación de fechas (`fechaEntrega >= fechaInicio`) y bloqueo de cierre a estado `Finalizado` si existen actividades pendientes o en proceso.
- **Administración de Actividades por Proyecto (CRUD completo):**
  - Bloqueo automático de registro en proyectos `Cancelado` o `Finalizado`.
  - Validación estricta de fecha límite dentro del rango `[fechaInicio, fechaEntrega]` del proyecto.
  - Detección y resaltado automático de actividades **atrasadas** (con conteo de días de atraso).
  - Validación de `horasEstimadas > 0` y `horasReales >= 0`.
  - Cálculo automático del porcentaje de avance por proyecto según actividades completadas.
  - Eliminación (`DELETE`) únicamente previa confirmación mediante modal.
- **Dashboard de Seguimiento en Tiempo Real:**
  - Tarjetas KPI: total de proyectos, proyectos activos (`En proceso`), proyectos finalizados y alerta visual de actividades atrasadas.
  - Filtros combinables por **responsable**, **estado** y **prioridad**.
  - Comparativa de porcentaje de avance y horas estimadas vs. horas reales por proyecto.
  - Dos gráficas dinámicas con **Chart.js** que se actualizan al modificar datos o filtros.

---

## Requisitos Previos

- **Node.js** `v20.19+`, `v22.12+` o `v24+` (verificado con Node `v24.20.0`).
- **npm** `v10+` (incluido con Node.js).

Verifica tus versiones instaladas:

```bash
node -v
npm -v
```

---

## Instalación Paso a Paso

1. **Abre una terminal en la carpeta raíz del proyecto (`ExamenFinal`):**
   ```bash
   cd "ExamenFinal"
   ```

2. **Instala todas las dependencias del proyecto (Angular, Bootstrap, Chart.js y JSON Server):**
   ```bash
   npm install
   ```

---

## Ejecución de la Aplicación

### Opción A — Ejecutar JSON Server y Angular simultáneamente (Recomendado)

Con un solo comando se levantan ambos servicios (`http://localhost:3000` y `http://localhost:4200`):

```bash
npm run dev
```

### Opción B — Ejecutar cada servicio en terminales separadas

1. **Terminal 1 — Iniciar la API REST simulada (JSON Server):**
   ```bash
   npm run api
   ```
   Endpoints disponibles en `http://localhost:3000`:
   - `http://localhost:3000/proyectos`
   - `http://localhost:3000/actividades`

2. **Terminal 2 — Iniciar el frontend Angular:**
   ```bash
   npm start
   ```
   Abre tu navegador en: **`http://localhost:4200`**

---

## Otros Comandos Útiles

| Comando | Descripción |
| :--- | :--- |
| `npm run api` | Inicia JSON Server observando `db.json` en el puerto `3000`. |
| `npm start` | Inicia el servidor de desarrollo de Angular (`ng serve`) en el puerto `4200`. |
| `npm run dev` | Inicia JSON Server y Angular en paralelo usando `concurrently`. |
| `npm run build` | Compila la aplicación para producción (`ng build`) en `dist/devtrack-pro`. |
| `npm test` | Ejecuta las pruebas unitarias de Angular/Jasmine (`business-rules.spec.ts`). |

---

## Rutas de la Aplicación

- `/dashboard` — Panel de seguimiento con KPIs, filtros combinables, alertas y gráficas dinámicas.
- `/proyectos` — Listado CRUD de proyectos con avance automático y filtros.
- `/proyectos/nuevo` — Formulario reactivo para registrar un nuevo proyecto.
- `/proyectos/:id` — Detalle del proyecto y gestión CRUD de sus actividades.
- `/proyectos/:id/editar` — Formulario reactivo para editar un proyecto existente.
- `/actividades` — Vista consolidada de todas las actividades con filtro de atrasadas.

---

## Datos Precargados (`db.json`)

El archivo `db.json` incluye datos realistas listos para pruebas:
- **5 proyectos** en distintos estados (`En proceso`, `Finalizado`, `Pendiente` y `Cancelado`) y prioridades (`Crítica`, `Alta`, `Media`, `Baja`).
- **15 actividades** con diversos responsables, horas estimadas/reales, prioridades y estados, incluyendo **4 actividades atrasadas** (`ACT-002`, `ACT-003`, `ACT-007` y `ACT-012`) para verificar las alertas visuales desde el primer arranque.
