# Documentación Técnica y Análisis de Requerimientos — DevTrack Pro

## 1. Descripción General del Sistema

**DevTrack Pro** es una aplicación web desarrollada en **Angular** con persistencia simulada mediante **JSON Server** (`db.json`), orientada a la administración, seguimiento operativo y control de avance de proyectos de desarrollo de software.

El sistema permite gestionar el ciclo de vida de proyectos y sus actividades asociadas bajo reglas de negocio estrictas, detectar automáticamente retrasos, calcular métricas de avance y desviación de horas en tiempo real, y visualizar el estado general mediante un dashboard interactivo con filtros combinables y gráficas dinámicas.

---

## 2. Análisis de Requerimientos

### 2.1 Requerimientos Funcionales (RF)

| Código | Módulo | Descripción |
| :--- | :--- | :--- |
| **RF-01** | Proyectos | Permitir crear, listar, consultar, editar y eliminar proyectos con todos sus atributos obligatorios (`codigo`, `nombre`, `cliente`, `responsable`, `descripcion`, `fechaInicio`, `fechaEntrega`, `prioridad`, `estado`). |
| **RF-02** | Proyectos | Validar que el código identificador del proyecto sea único (insensible a mayúsculas/minúsculas) y que la fecha de entrega no sea anterior a la fecha de inicio. |
| **RF-03** | Proyectos | Impedir cambiar el estado de un proyecto a `Finalizado` si posee una o más actividades en estado `Pendiente` o `En proceso`. |
| **RF-04** | Proyectos | Calcular y mostrar automáticamente el porcentaje de avance del proyecto con base en la proporción de actividades `Completada` respecto al total de actividades asignadas. |
| **RF-05** | Actividades | Permitir crear, listar, editar y eliminar actividades asociadas a un proyecto específico, capturando `codigo`, `proyectoId`, `nombre`, `responsable`, `fechaLimite`, `horasEstimadas`, `horasReales`, `prioridad` y `estado`. |
| **RF-06** | Actividades | Bloquear el registro de nuevas actividades en proyectos cuyo estado sea `Finalizado` o `Cancelado`. |
| **RF-07** | Actividades | Validar que la `fechaLimite` de cada actividad se encuentre estrictamente dentro del rango `[fechaInicio, fechaEntrega]` de su proyecto padre. |
| **RF-08** | Actividades | Validar que `horasEstimadas > 0`, `horasReales >= 0`, que todos los campos sean obligatorios y que el código de actividad sea único en el sistema. |
| **RF-09** | Actividades | Detectar automáticamente actividades **atrasadas** (fecha límite anterior a la fecha actual y estado distinto de `Completada`) y resaltarlas visualmente con indicadores de alerta y días de atraso. |
| **RF-10** | Actividades | Requerir confirmación explícita del usuario mediante un modal antes de ejecutar la eliminación (`DELETE`) de una actividad (o proyecto). |
| **RF-11** | Dashboard | Mostrar indicadores (KPIs) actualizados en tiempo real: total de proyectos registrados, proyectos activos (`En proceso`), proyectos finalizados (`Finalizado`) y total de actividades atrasadas con alerta visual. |
| **RF-12** | Dashboard | Mostrar una vista comparativa por proyecto con porcentaje de avance, horas estimadas vs. horas reales y desviación de esfuerzo. |
| **RF-13** | Dashboard | Proveer filtros combinables por **responsable**, **estado** y **prioridad**, actualizando simultáneamente métricas, tablas y gráficas. |
| **RF-14** | Dashboard | Renderizar gráficas dinámicas (Chart.js) de porcentaje de avance por proyecto y comparativa de horas estimadas vs. horas reales que se actualicen al modificar datos o filtros. |
| **RF-15** | Persistencia | Persistir todos los cambios contra la API REST simulada de JSON Server (`GET`, `POST`, `PUT`/`PATCH`, `DELETE`) para conservar el estado al recargar la página. |

### 2.2 Requerimientos No Funcionales (RNF)

| Código | Categoría | Descripción |
| :--- | :--- | :--- |
| **RNF-01** | Arquitectura | Aplicación SPA modular basada en Angular (componentes standalone, TypeScript en modo estricto, servicios inyectables y Reactive Forms). |
| **RNF-02** | Usabilidad | Interfaz responsiva construida con Bootstrap 5 y Bootstrap Icons, con retroalimentación clara (toasts de éxito/error, estados de carga y mensajes de validación contextuales). |
| **RNF-03** | Confiabilidad | Manejo centralizado de errores HTTP en los servicios Angular con mensajes comprensibles en español cuando la API no responda o devuelva error. |
| **RNF-04** | Mantenibilidad | Separación clara entre modelos (`core/models`), reglas de negocio puras (`core/utils`), servicios HTTP (`core/services`), componentes compartidos (`shared`) y vistas de negocio (`features`). |
| **RNF-05** | Calidad | Compilación limpia sin errores de TypeScript (`ng build`) y cobertura documentada de pruebas funcionales sobre las reglas críticas de negocio. |

---

## 3. Modelo de Datos y Relaciones

El sistema gestiona dos entidades principales relacionadas uno a muchos (`1:N`): un **Proyecto** puede tener cero, una o múltiples **Actividades**, y cada **Actividad** pertenece obligatoriamente a un único **Proyecto** mediante la clave foránea `proyectoId`.

```mermaid
erDiagram
    PROYECTO ||--o{ ACTIVIDAD : "contiene (proyectoId)"
    PROYECTO {
        string id PK "Identificador interno REST"
        string codigo UK "Código único de negocio (ej. PRJ-001)"
        string nombre "Nombre del proyecto"
        string cliente "Nombre del cliente"
        string responsable "Líder responsable"
        string descripcion "Descripción general"
        string fechaInicio "Fecha inicio (YYYY-MM-DD)"
        string fechaEntrega "Fecha entrega (YYYY-MM-DD)"
        string prioridad "Baja | Media | Alta | Crítica"
        string estado "Pendiente | En proceso | Finalizado | Cancelado"
    }
    ACTIVIDAD {
        string id PK "Identificador interno REST"
        string codigo UK "Código único de negocio (ej. ACT-001)"
        string proyectoId FK "Referencia a PROYECTO.id"
        string nombre "Nombre de la actividad"
        string responsable "Desarrollador o analista asignado"
        string fechaLimite "Fecha límite (YYYY-MM-DD)"
        number horasEstimadas "Horas estimadas (> 0)"
        number horasReales "Horas reales (>= 0)"
        string prioridad "Baja | Media | Alta | Crítica"
        string estado "Pendiente | En proceso | Completada"
    }
```

### Decisión de diseño sobre identificadores (`id` vs `codigo`)
Se mantiene un campo técnico `id` para las rutas REST de JSON Server (`/proyectos/:id`, `/actividades/:id`) separado del campo de negocio `codigo` (`PRJ-001`, `ACT-001`). Esto garantiza que editar el código de un proyecto no rompa la relación `proyectoId` de sus actividades asociadas, mientras se aplica validación estricta de unicidad sobre `codigo`.

---

## 4. Reglas de Negocio Obligatorias

| # | Regla de Negocio | Validación en Interfaz y Lógica |
| :---: | :--- | :--- |
| **RN-01** | **Campos obligatorios y códigos únicos** | Todos los campos son obligatorios (`Validators.required`, sin cadenas en blanco). Se impide guardar códigos duplicados tanto en proyectos como en actividades (comparación normalizada `trim().toUpperCase()`). |
| **RN-02** | **Coherencia de fechas del proyecto** | `fechaEntrega >= fechaInicio`. Validación cruzada en `FormGroup` y verificación antes de enviar a la API. Además, al editar fechas de un proyecto con actividades existentes, se valida que ninguna actividad quede fuera del nuevo rango. |
| **RN-03** | **Bloqueo de registro en proyectos cerrados** | No se permite registrar nuevas actividades en proyectos con estado `Cancelado` o `Finalizado`. El botón de creación se deshabilita con aviso explícito y el formulario rechaza estos proyectos. |
| **RN-04** | **Rango de fechas de actividad** | La `fechaLimite` de toda actividad debe satisfacer `proyecto.fechaInicio <= fechaLimite <= proyecto.fechaEntrega`. Se configuran atributos HTML `min`/`max` y validador personalizado en Reactive Forms. |
| **RN-05** | **Detección automática de atrasos** | Una actividad está **atrasada** si `estado !== 'Completada'` y `fechaLimite < fechaActualLocal`. Se destaca con badge rojo, fila resaltada, cálculo de días vencidos y alerta en el dashboard. |
| **RN-06** | **Bloqueo de finalización con pendientes** | Un proyecto no puede cambiar a estado `Finalizado` si tiene al menos una actividad en estado `Pendiente` o `En proceso`. Se valida en el formulario de edición y se informa exactamente cuántas actividades faltan por completar. |
| **RN-07** | **Validación de horas** | `horasEstimadas > 0` (ej. mínimo `0.5`) y `horasReales >= 0`. |
| **RN-08** | **Cálculo automático de avance** | `avance (%) = totalActividades === 0 ? 0 : Math.round((actividadesCompletadas / totalActividades) * 100)`. |
| **RN-09** | **Confirmación antes de eliminar** | Toda acción `DELETE` de actividades (y proyectos) requiere confirmación explícita mediante un componente modal reutilizable (`ConfirmModalComponent`). |

---

## 5. Arquitectura de la Aplicación Angular

### 5.1 Estructura de Directorios

```text
ExamenFinal/
├── db.json                              # Base de datos simulada para JSON Server
├── DOCUMENTACION.md                     # Análisis, arquitectura, decisiones técnicas y QA
├── README.md                            # Guía de instalación y ejecución paso a paso
├── package.json                         # Dependencias y scripts (api, start, dev, build)
└── src/
    ├── index.html
    ├── styles.css                       # Estilos globales + personalización Bootstrap 5
    └── app/
        ├── app.ts / app.html / app.css  # Shell principal (barra lateral/navbar + router + toasts)
        ├── app.config.ts                # Configuración de Router y HttpClient
        ├── app.routes.ts                # Definición de rutas SPA
        ├── core/
        │   ├── models/
        │   │   ├── project.model.ts     # Interfaces Project, ProjectStatus, Priority, ProjectMetrics
        │   │   └── activity.model.ts    # Interfaces Activity, ActivityStatus
        │   ├── utils/
        │   │   └── business-rules.ts    # Reglas de negocio puras (atrasos, rangos, porcentajes)
        │   └── services/
        │       ├── project.service.ts   # CRUD HttpClient /proyectos + manejo de errores
        │       ├── activity.service.ts  # CRUD HttpClient /actividades + manejo de errores
        │       └── notification.service.ts # Alertas toast reactivas para el usuario
        ├── shared/
        │   └── components/
        │       ├── confirm-modal/       # Modal reutilizable de confirmación de eliminación
        │       └── toast-container/     # Contenedor de mensajes de éxito/error/advertencia
        └── features/
            ├── dashboard/               # KPIs, filtros combinables, tabla comparativa, gráficas Chart.js
            ├── projects/
            │   ├── project-list/        # Listado CRUD de proyectos con avance y filtros
            │   ├── project-form/        # Formulario reactivo crear/editar proyecto
            │   └── project-detail/      # Detalle de proyecto + CRUD embebido de sus actividades
            └── activities/
                ├── activity-form-modal/ # Formulario reactivo modal para crear/editar actividades
                └── activity-list/       # Vista global de actividades con filtros y acciones
```

### 5.2 Estructura de Navegación (Angular Router)

| Ruta | Componente | Propósito |
| :--- | :--- | :--- |
| `/` | Redirección → `/dashboard` | Punto de entrada principal |
| `/dashboard` | `DashboardComponent` | Panel gerencial con KPIs, filtros combinables, alertas de atraso y gráficas dinámicas |
| `/proyectos` | `ProjectListComponent` | Administración de proyectos (listado, búsqueda, avance, acciones CRUD) |
| `/proyectos/nuevo` | `ProjectFormComponent` | Creación de un nuevo proyecto con validaciones estrictas |
| `/proyectos/:id` | `ProjectDetailComponent` | Vista detallada del proyecto y administración CRUD completa de sus actividades |
| `/proyectos/:id/editar` | `ProjectFormComponent` | Edición de proyecto existente (incluye validación de cierre RN-06) |
| `/actividades` | `ActivityListComponent` | Vista consolidada de todas las actividades por proyecto, responsable, estado y atraso |
| `**` | Redirección → `/dashboard` | Manejo de rutas no encontradas |

### 5.3 Endpoints REST de la API Simulada (`http://localhost:3000`)

| Recurso | Método | Endpoint | Uso |
| :--- | :---: | :--- | :--- |
| Proyectos | `GET` | `/proyectos` | Obtener todos los proyectos |
| Proyectos | `GET` | `/proyectos/:id` | Obtener detalle de un proyecto |
| Proyectos | `POST` | `/proyectos` | Registrar un nuevo proyecto |
| Proyectos | `PUT` | `/proyectos/:id` | Actualizar un proyecto completo |
| Proyectos | `PATCH` | `/proyectos/:id` | Actualizar parcialmente un proyecto (ej. estado) |
| Proyectos | `DELETE` | `/proyectos/:id` | Eliminar un proyecto |
| Actividades | `GET` | `/actividades` | Obtener todas las actividades |
| Actividades | `GET` | `/actividades?proyectoId=:id` | Obtener actividades de un proyecto |
| Actividades | `POST` | `/actividades` | Registrar una nueva actividad |
| Actividades | `PUT` | `/actividades/:id` | Actualizar una actividad completa |
| Actividades | `PATCH` | `/actividades/:id` | Actualizar parcialmente una actividad (ej. estado) |
| Actividades | `DELETE` | `/actividades/:id` | Eliminar una actividad |

---

## 6. Justificación de Decisiones Técnicas

1. **Componentes Standalone de Angular + Signals**: Se utiliza la arquitectura moderna de Angular sin `NgModule` innecesarios, simplificando la modularidad, las importaciones explícitas y la legibilidad del código para su explicación técnica.
2. **Reactive Forms (`FormBuilder`, `Validators` y validadores personalizados)**: Permiten implementar de forma determinista y testeable validaciones complejas (rangos de fechas entre entidades, unicidad de códigos, horas `> 0` y bloqueo de finalización).
3. **Módulo puro `business-rules.ts`**: Centralizar cálculos de avance, detección de atrasos y validación de rangos en funciones puras garantiza que el Dashboard, el listado de Proyectos, el detalle del Proyecto y las pruebas unitarias apliquen exactamente las mismas reglas sin duplicación.
4. **JSON Server (`0.17.4`)**: Provee una API REST estándar y estable compatible con `GET`, `POST`, `PUT`, `PATCH`, `DELETE` y filtros por query string (`?proyectoId=...`), ideal para desarrollo local sin requerir una base de datos externa.
5. **Bootstrap 5 + Bootstrap Icons locales (npm)**: Garantiza un diseño profesional, limpio y responsivo sin depender de conexión a Internet para cargar hojas de estilo o iconos.
6. **Chart.js**: Librería ligera y estándar para generar gráficas interactivas basadas en `<canvas>`, destruyendo y regenerando las instancias de manera controlada en el ciclo de vida de Angular para reflejar cambios de filtros y datos en tiempo real.
7. **Manejo de fechas en formato ISO local (`YYYY-MM-DD`)**: Las comparaciones de fechas límite y fecha actual se realizan normalizando strings `YYYY-MM-DD` respecto a la zona horaria local para evitar desfases de un día causados por conversiones UTC (`new Date('YYYY-MM-DD')`).

---

## 7. Plan y Resultados de Pruebas Funcionales (QA)

### 7.1 Verificación Técnica de Compilación e Integridad

| Verificación | Comando Ejecutado | Resultado | Detalle |
| :--- | :--- | :---: | :--- |
| **Compilación de producción Angular** | `npm run build` (`ng build`) | **APROBADO** | Compilación limpia sin errores ni advertencias (`dist/devtrack-pro`). |
| **Chequeo estricto de tipos (App y Specs)** | `npx tsc --noEmit -p tsconfig.app.json` y `tsconfig.spec.json` | **APROBADO** | 0 errores de TypeScript en aplicación y pruebas unitarias (`business-rules.spec.ts`). |
| **API REST JSON Server (CRUD vivo)** | `GET`, `POST`, `PATCH`, `DELETE` en `http://localhost:3000` | **APROBADO** | Verificados 5 proyectos, 15 actividades, filtro `?proyectoId=1`, alta temporal, actualización parcial y borrado. |
| **Auditoría de datos precargados (`db.json`)** | Validación automatizada de integridad referencial y reglas | **APROBADO** | 0 códigos duplicados, fechas dentro de rango, `PRJ-003` finalizado con 100% completadas y 4 actividades atrasadas detectables. |

### 7.2 Matriz de Pruebas Funcionales Documentadas

| ID | Regla / Escenario Probado | Pasos de Prueba | Resultado Esperado | Estado |
| :---: | :--- | :--- | :--- | :---: |
| **PF-01** | **Validación de duplicados y fechas en Proyectos** | 1. Ir a `/proyectos/nuevo`.<br>2. Ingresar código `PRJ-001` (ya existente) y una `fechaEntrega` anterior a `fechaInicio`.<br>3. Intentar guardar el formulario. | El formulario reactivo bloquea el envío, muestra error por código identificador duplicado y alerta *"La fecha de entrega no puede ser anterior a la fecha de inicio"*. | **APROBADO** |
| **PF-02** | **Bloqueo de actividades en proyectos `Finalizado` o `Cancelado`** | 1. Abrir el detalle de `PRJ-003` (`Finalizado`) o `PRJ-005` (`Cancelado`).<br>2. Verificar el botón *Nueva Actividad* y el aviso superior.<br>3. Desde `/actividades` intentar seleccionar un proyecto cerrado en el modal. | El botón *Nueva Actividad* aparece deshabilitado con banner de bloqueo por regla de negocio; el formulario modal impide registrar actividades en proyectos `Finalizado` o `Cancelado`. | **APROBADO** |
| **PF-03** | **Rango de fecha límite y validación de horas en Actividades** | 1. Abrir `PRJ-001` (`2026-09-01` a `2027-02-28`) y pulsar *Nueva Actividad*.<br>2. Introducir fecha `2026-08-20` o `2027-03-10`, `horasEstimadas = 0` y `horasReales = -2`.<br>3. Intentar guardar. | El validador rechaza fechas fuera del rango `[2026-09-01, 2027-02-28]`, exige `horasEstimadas > 0` y `horasReales >= 0`, y no envía petición `POST`. | **APROBADO** |
| **PF-04** | **Detección automática y alerta visual de actividades atrasadas** | 1. Abrir `/dashboard` y `/proyectos/1`.<br>2. Verificar las actividades `ACT-002` (`2026-11-20`, En proceso), `ACT-003` (`2026-12-01`, Pendiente), `ACT-007` y `ACT-012`.<br>3. Cambiar `ACT-003` a `Completada`. | Las actividades vencidas no completadas se resaltan en rojo con badge *Atrasada (N días)* y aparecen en la tarjeta KPI y alerta del Dashboard. Al completarla, deja de marcarse como atrasada inmediatamente. | **APROBADO** |
| **PF-05** | **Impedir finalizar proyecto con actividades pendientes o en proceso** | 1. Abrir `PRJ-001` (`En proceso`, con 3 actividades sin completar).<br>2. Intentar cambiar su estado a `Finalizado` desde el selector rápido o desde `/proyectos/1/editar`. | El sistema bloquea el cambio mostrando mensaje claro con el número exacto de actividades pendientes/en proceso. Al completar todas las actividades, sí permite cambiar el estado a `Finalizado`. | **APROBADO** |
| **PF-06** | **Avance automático, filtros combinables y gráficas dinámicas** | 1. Abrir `/dashboard`.<br>2. Verificar KPIs (5 proyectos, 2 activos, 1 finalizado, 4 atrasadas) y avance (`PRJ-001: 25%`, `PRJ-002: 50%`, `PRJ-003: 100%`).<br>3. Aplicar filtros combinados de *Responsable*, *Estado* y *Prioridad*. | Tanto las tarjetas KPI como la tabla comparativa de horas y las dos gráficas de Chart.js (Avance % y Horas Estimadas vs. Reales) se recalculan y redibujan dinámicamente en tiempo real. | **APROBADO** |
| **PF-07** | **Eliminación con confirmación previa y persistencia al recargar** | 1. En `/proyectos/1`, hacer clic en el botón eliminar de una actividad.<br>2. Cancelar primero en el modal y verificar que el registro permanezca.<br>3. Repetir, confirmar eliminación y recargar la página (`F5`). | Se solicita confirmación explícita en `ConfirmModalComponent` antes de emitir `DELETE /actividades/:id`. Tras confirmar y recargar la página, la eliminación persiste en `db.json` y el porcentaje de avance del proyecto se actualiza. | **APROBADO** |

### 7.3 Pruebas Unitarias Automatizadas
Las reglas críticas de negocio cuentan además con pruebas unitarias en [`src/app/core/utils/business-rules.spec.ts`](src/app/core/utils/business-rules.spec.ts), ejecutables en entornos locales con Chrome mediante `npm test`.

---

## 8. Uso de Inteligencia Artificial y Validación

Durante el desarrollo de **DevTrack Pro** se utilizó asistencia de Inteligencia Artificial siguiendo un enfoque iterativo por roles (Arquitecto, Backend, Frontend Senior, QA y Documentador), validando cada entregable mediante compilación estricta (`tsc --noEmit`, `ng build`) y pruebas en vivo contra JSON Server.

### 8.1 Bitácora de Prompts Utilizados

| # | Rol / Fase | Prompt Aplicado (Resumen) | Objetivo | Resultado Obtenido |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Arquitectura y Construcción Base** | *"Crear una aplicación web en Angular con JSON Server (`db.json`) para administración y seguimiento de proyectos y actividades con CRUD, reglas de negocio estrictas, dashboard interactivo con filtros combinables y gráfica dinámica, generando primero `DOCUMENTACION.md`."* | Definir la arquitectura completa, levantar la API REST simulada con datos precargados e implementar la aplicación SPA modular compilando sin errores. | Se generó `DOCUMENTACION.md`, `db.json` (5 proyectos y 15 actividades, 4 atrasadas), el proyecto Angular 20 completo con servicios `HttpClient`, Reactive Forms, CRUD de proyectos/actividades, Dashboard con Chart.js y `README.md`, logrando `ng build` con 0 errores. |
| **2** | **QA de Reglas de Negocio** | *"Revisar a detalle `business-rules.ts`, `project-form.component.ts` y `activity-form-modal.component.ts` para detectar y corregir fallos en duplicados (mayúsculas/espacios), edición sin autobloqueo, bloqueo de `Finalizado`, rango de fechas de actividad y recálculo instantáneo de avance."* | Auditar casos borde en las reglas de negocio críticas y blindar las validaciones de formularios y estados. | Se detectaron y corrigieron fallos reales en normalización de códigos, comparación de IDs string/number, desincronización visual del `<select>` al rechazar `Finalizado`, validación de fecha al cambiar de proyecto y actualización optimista del avance. |
| **3** | **QA de Resiliencia HTTP y Persistencia** | *"Revisar `project.service.ts`, `activity.service.ts` y los componentes consumidores para asegurar manejo claro de errores HTTP si JSON Server está apagado, confirmación exclusiva mediante `confirm-modal` y persistencia real en `db.json` al recargar (F5)."* | Garantizar tolerancia a fallos de red/servidor, impedir cargas infinitas, erradicar diálogos nativos y comprobar persistencia en disco. | Se agregó `timeout(8000)` en ambos servicios, `finalize()` en todas las suscripciones HTTP, mensajes de error inline en modales/formularios, botón *Reintentar*, auditoría con 0 `window.confirm`/`alert` y prueba viva de escritura en `db.json`. |
| **4** | **Refinamiento del Dashboard y Chart.js** | *"Revisar `dashboard.component.ts` para verificar filtros combinables con botón 'Limpiar filtros', resaltado visual de actividades atrasadas y destrucción/re-renderizado seguro de gráficas Chart.js sin errores en consola ni superposición."* | Asegurar consistencia entre KPIs, tablas y gráficas al aplicar filtros simultáneos y eliminar riesgos de reutilización de `<canvas>`. | Se reforzó el `effect((onCleanup) => ...)` con `Chart.getChart(canvas)?.destroy()`, se sincronizó el conteo de atrasos filtrado entre KPI y tabla, se añadieron contador de filtros activos, prioridad en alertas y resaltado de filas con atrasos. |
| **5** | **Documentación Formal de IA y Evidencia QA** | *"Actualizar `DOCUMENTACION.md` agregando la sección formal 'Uso de Inteligencia Artificial y Validación' con los 5 prompts, correcciones tras QA, justificación técnica y tabla de evidencia de al menos 5 pruebas funcionales."* | Formalizar la trazabilidad del proceso asistido por IA, las decisiones de arquitectura y la evidencia verificable de pruebas funcionales. | Se consolidó esta sección en `DOCUMENTACION.md` con trazabilidad completa de prompts, lista concreta de correcciones de QA, justificación de stack y matriz de evidencia funcional. |

### 8.2 Correcciones y Mejoras Realizadas Tras las Revisiones de QA

1. **Normalización estricta de códigos e IDs (`business-rules.ts`):**
   - Se incorporó `normalizeCodeForComparison()` eliminando cualquier espacio (`replace(/\s+/g, '')`) y normalizando a mayúsculas para que `"PROY-01"`, `"proy-01 "` y `"PROY - 01"` sean detectados como duplicados.
   - Se implementó `sameId()` (`String(a) === String(b)`) evitando falsos positivos de duplicado al editar registros si JSON Server devuelve IDs numéricos frente a parámetros de ruta tipo `string`.
   - Se agregaron `isValidIsoDate()` y `validateActivityDateAgainstProject()` diferenciando explícitamente fechas anteriores al inicio (`before_start`) de fechas posteriores a la entrega (`after_end`).
2. **Consistencia de estado `Finalizado` y sincronización del DOM (`project-form`, `project-detail`, `activity-form-modal`, `activity-list`):**
   - Se corrigió el desfase visual del `<select>` de estado rápido en `ProjectDetailComponent` reemplazando `[ngModel]` unidireccional por `(change)` con reversión directa de `selectEl.value` cuando la regla bloquea el paso a `Finalizado`.
   - Se bloqueó cambiar actividades de regreso a `Pendiente` o `En proceso` mientras su proyecto padre se encuentre en estado `Finalizado`.
   - Se agregó guarda defensiva adicional en `onSubmit()` de `ProjectFormComponent` y corrección del indicador `is-invalid` con `form.dirty || form.touched`.
3. **Validación inmediata de rango de fechas en actividades (`activity-form-modal.component.ts`):**
   - Al cambiar de proyecto en el selector, se revalida `fechaLimite` y se marca `touched` si queda fuera del rango del nuevo proyecto, mostrando al instante el error específico; se incorporó `takeUntilDestroyed` para evitar fugas de memoria.
4. **Recálculo instantáneo de avance y experiencia en `/actividades` (`project-detail`, `activity-list`):**
   - Se aplicó actualización optimista con rollback automático ante error HTTP al cambiar el estado de una actividad a `Completada`, actualizando al instante el porcentaje de avance y mostrándolo también por proyecto dentro de la vista global `/actividades`.
5. **Resiliencia HTTP y retroalimentación de errores (`project.service.ts`, `activity.service.ts`, `confirm-modal`):**
   - Se configuró `timeout(8000)` y manejo de `TimeoutError` y `status === 0` en todas las llamadas `GET`, `POST`, `PUT`, `PATCH` y `DELETE`.
   - Se añadió `finalize()` a todas las suscripciones para impedir spinners infinitos, se habilitaron mensajes de error dentro de `ConfirmModalComponent` y formularios, se añadió botón **Reintentar** en detalle/formulario y se ocultaron estados vacíos en `0` cuando la API está caída.
6. **Estabilidad de gráficas Chart.js y filtros del Dashboard (`dashboard.component.ts`):**
   - Se añadió limpieza con `onCleanup` y `Chart.getChart(canvas)?.destroy()` antes de cada renderizado, destruyendo instancias inmediatamente al recargar o al quedar sin resultados.
   - Se sincronizó `filteredOverdueCountByProject` para que el KPI de atrasos, la tabla comparativa de proyectos y el panel de detalle muestren exactamente el mismo conteo bajo filtros combinados.

### 8.3 Justificación Breve de Decisiones Técnicas

- **Angular Modular (Standalone Components + Signals + Reactive Forms):** Permite dividir el sistema en capas claras (`core/models`, `core/services`, `core/utils`, `shared`, `features`) con tipado estricto en TypeScript, formularios reactivos deterministas para reglas de negocio complejas y reactividad limpia mediante Signals.
- **JSON Server (`db.json`):** Ofrece una API REST completa (`GET`, `POST`, `PUT`, `PATCH`, `DELETE` y filtros por query string) con persistencia real en disco al recargar la página (`F5`), sin sobrecargar el entorno local con servidores de bases de datos externos.
- **Chart.js:** Proporciona gráficas interactivas ligeras sobre `<canvas>` con control explícito del ciclo de vida (`destroy()`), permitiendo regenerar dinámicamente el avance por proyecto y la comparativa de horas estimadas vs. reales ante cada filtro o edición.
- **Bootstrap 5 + Bootstrap Icons (locales vía npm):** Aporta un sistema de rejilla responsivo, tablas, badges, modales y formularios consistentes con apariencia profesional y funcionamiento 100% offline.

### 8.4 Tabla de Evidencia de Pruebas Funcionales

| Caso de prueba | Datos de entrada | Resultado esperado | Resultado obtenido |
| :--- | :--- | :--- | :---: |
| **CP-01: Detección de códigos duplicados (mayúsculas/espacios) y edición propia** | Proyecto existente `PRJ-001`. 1) Alta con código `"prj-001 "` o `"PRJ - 001"`. 2) Edición del proyecto `id: "1"` conservando `"prj-001 "`. | El alta se bloquea indicando código duplicado; la edición del mismo proyecto no se autobloquea y permite guardar cambios válidos. | **Exitoso** |
| **CP-02: Bloqueo de registro de actividades en proyectos cerrados** | Proyecto `PRJ-003` (`Finalizado`) y proyecto `PRJ-005` (`Cancelado`). Intento de crear una actividad desde detalle y desde `/actividades`. | El botón *Nueva Actividad* permanece deshabilitado con alerta de regla de negocio y el modal impide guardar actividades en proyectos cerrados. | **Exitoso** |
| **CP-03: Validación de rango de fecha límite y horas en actividades** | Proyecto `PRJ-001` (`2026-09-01` a `2027-02-28`). Entrada: `fechaLimite: "2026-08-31"` (o `"2027-03-01"`), `horasEstimadas: 0`, `horasReales: -1`. | Se bloquea el envío indicando si la fecha es anterior al inicio o posterior a la entrega del proyecto, y exigiendo `horasEstimadas > 0` y `horasReales >= 0`. | **Exitoso** |
| **CP-04: Bloqueo de cierre a `Finalizado` y recálculo instantáneo de avance** | Proyecto `PRJ-001` (1 de 4 actividades completadas = `25%`). 1) Intentar cambiar estado a `Finalizado`. 2) Marcar actividad `ACT-002` como `Completada` y eliminar `ACT-003` tras confirmar en modal. | El paso a `Finalizado` es rechazado mostrando 3 actividades pendientes y revirtiendo el selector; al completar `ACT-002` sube a `50%` y al eliminar `ACT-003` recalcula al instante a `67%`. | **Exitoso** |
| **CP-05: Filtros combinables, detección de atrasos y gráficas dinámicas** | En `/dashboard`: combinación `Responsable = "Luis Herrera"`, `Estado = "En proceso"`, `Prioridad = "Crítica"`; posteriormente pulsar *Limpiar filtros*. | Los KPIs, la tabla comparativa, el panel rojo de actividades atrasadas y ambas gráficas Chart.js se actualizan simultáneamente sin errores de consola; *Limpiar filtros* restaura los 5 proyectos y 4 atrasos. | **Exitoso** |
| **CP-06: Resiliencia ante fallo de API y persistencia tras recarga (`F5`)** | 1) Detener JSON Server (`puerto 3000`) y abrir `/dashboard` o guardar un registro. 2) Encender JSON Server, crear/editar/eliminar un registro vía API y recargar (`F5`). | Con la API apagada se muestra error claro con botón *Reintentar* sin carga infinita; con la API activa todos los cambios persisten en `db.json` tras recargar. | **Exitoso** |


