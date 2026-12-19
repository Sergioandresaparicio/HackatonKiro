# Requirements Document — Ticket Lifecycle and Assignment

## Introduction

Esta spec cubre el núcleo operativo de **Service Desk**: creación, consulta y edición de
incidencias técnicas (tickets), asignación y reasignación a técnicos, transiciones del ciclo de
vida gobernadas por reglas persistidas, comentarios públicos/internos, historial inmutable,
métricas por alcance y las vistas Web Components que consumen estos contratos.

Glosario:
- **Solicitante (applicant):** usuario que creó el ticket.
- **Técnico asignado:** usuario con rol `TECHNICIAN` referenciado en `tickets.technician`.
- **Alcance:** conjunto de tickets visibles para un principal según su rol y permisos.

## Requirements

### REQ-01: Creación de incidencias técnicas
**User Story:** Como usuario solicitante, quiero registrar una incidencia con título, descripción, categoría y prioridad, para que sea atendida por soporte técnico.
#### Acceptance Criteria
1. WHEN un usuario autenticado con rol `USER` o autoridad `TICKET_CREATE` envía `POST /api/tickets` con datos válidos, THE SYSTEM SHALL crear el ticket en estado `OPEN`, sin técnico, registrar `StatusHistory` con acción `CREATION` y `previousStatus = null`, y responder HTTP `201` con `TicketResponse`.
2. IF el título tiene menos de 5 o más de 150 caracteres, THEN THE SYSTEM SHALL rechazar la petición con HTTP `400` detallando el error en `errors.title`.
3. IF la descripción tiene menos de 10 o más de 2000 caracteres, THEN THE SYSTEM SHALL responder HTTP `400` con `errors.description`.
4. IF `category` o `priority` es nulo o no pertenece a los valores ES/EN soportados, THEN THE SYSTEM SHALL responder HTTP `400`.
5. WHEN la categoría o prioridad llega en inglés (`NETWORK`, `ACCESS`, `OTHER`, `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), THE SYSTEM SHALL persistir el valor canónico en español (`REDES`, `ACCESOS`, `OTROS`, `BAJA`, `MEDIA`, `ALTA`, `CRITICA`).
6. IF el principal no tiene rol `USER` ni autoridad `TICKET_CREATE`, THEN THE SYSTEM SHALL responder HTTP `403`.
7. IF la petición no trae JWT o el JWT es inválido/expirado, THEN THE SYSTEM SHALL responder HTTP `401` con cuerpo JSON.

### REQ-02: Consulta y edición de tickets
**User Story:** Como usuario de Service Desk, quiero consultar los tickets de mi alcance y, como solicitante, corregir mi ticket mientras nadie lo atiende, para mantener la información precisa.
#### Acceptance Criteria
1. WHEN un principal con rol `ADMIN` o autoridad `TICKET_READ_ALL` invoca `GET /api/tickets`, THE SYSTEM SHALL devolver todos los tickets ordenados por `createdAt` descendente.
2. WHEN un principal con rol `TECHNICIAN` o autoridad `TICKET_READ_ASSIGNED` (sin `TICKET_READ_ALL`) invoca `GET /api/tickets`, THE SYSTEM SHALL devolver solo los tickets asignados a él.
3. WHEN cualquier otro principal invoca `GET /api/tickets`, THE SYSTEM SHALL devolver solo los tickets donde es solicitante.
4. WHERE se envían filtros opcionales `status`, `priority` o `category` (en ES o EN), THE SYSTEM SHALL combinarlos con el alcance mediante `TicketSpecifications`.
5. WHEN se invoca `GET /api/tickets/{id}`, THE SYSTEM SHALL aplicar `TicketAccessPolicy.assertCanView` (permitido a `ADMIN`, `TICKET_READ_ALL`, solicitante o técnico asignado) y responder `403` en otro caso o `404` si no existe.
6. WHEN el solicitante envía `PUT /api/tickets/{id}` con datos válidos mientras el ticket está `OPEN` y sin técnico, THE SYSTEM SHALL actualizar título, descripción, categoría y prioridad y responder `200`.
7. IF quien edita no es el solicitante, THEN THE SYSTEM SHALL responder `403`; IF el ticket ya fue asignado o cambió de estado, THEN THE SYSTEM SHALL responder `409`.
8. IF un filtro `status`, `priority` o `category` es inválido, THEN THE SYSTEM SHALL responder `400`.

### REQ-03: Asignación y reasignación técnica
**User Story:** Como administrador, quiero asignar y reasignar tickets a técnicos viendo su carga, para distribuir el trabajo de forma equilibrada.
#### Acceptance Criteria
1. WHEN un `ADMIN` envía `PUT` o `PATCH /api/tickets/{ticketId}/assign` con `technicianUsername` sobre un ticket `OPEN`, THE SYSTEM SHALL bloquear el ticket con `PESSIMISTIC_WRITE`, fijar el técnico, pasar a `ASSIGNED`, incrementar `activeTicketsCount`, actualizar `lastAssignedAt`, registrar `TicketAssignmentLog` (`INITIAL`, `previousTechnician = null`) y `StatusHistory` (`ASSIGNMENT`), y responder `200` con `TicketAssignmentResponse`.
2. IF el ticket no está `OPEN` (incluido `CLOSED`), THEN THE SYSTEM SHALL responder `400`.
3. IF el usuario destino no tiene rol `TECHNICIAN`, THEN THE SYSTEM SHALL responder `403`; IF no existe, THEN `404`.
4. WHEN un `ADMIN` envía `PUT /api/tickets/{ticketId}/reassign` con `technicianUsername` y `justification` sobre un ticket `ASSIGNED`, THE SYSTEM SHALL decrementar la carga del técnico anterior (sin bajar de 0), incrementar la del nuevo, registrar `TicketAssignmentLog` (`REASSIGNMENT`) y `StatusHistory` (`ASSIGNMENT`), y responder `200`.
5. IF la reasignación ocurre fuera de `ASSIGNED` o apunta al mismo técnico, THEN THE SYSTEM SHALL responder `400`; IF `justification` está vacía o supera 300 caracteres, THEN `400`.
6. IF el principal no es `ADMIN`, THEN THE SYSTEM SHALL responder `403`.
7. WHEN el perfil técnico no existe aún, THE SYSTEM SHALL crearlo de forma transaccional antes de actualizar su carga.

### REQ-04: Transiciones del ciclo de vida
**User Story:** Como técnico o solicitante, quiero avanzar el ticket por su ciclo de vida con reglas claras, para que el estado refleje el trabajo real.
#### Acceptance Criteria
1. WHEN la aplicación arranca, THE SYSTEM SHALL asegurar en `ticket_lifecycle_rules` las reglas `OPEN→ASSIGNED (ASSIGN, ADMIN)`, `ASSIGNED→ASSIGNED (REASSIGN, ADMIN)`, `ASSIGNED→IN_PROGRESS (START_PROGRESS, TECHNICIAN, técnico asignado)`, `IN_PROGRESS→RESOLVED (RESOLVE, TECHNICIAN, técnico asignado)` y `RESOLVED→CLOSED (CONFIRM_CLOSE, USER, solicitante)`.
2. WHEN se invoca `POST /api/tickets/{ticketId}/transitions` o `PATCH /api/tickets/{ticketId}/status` con `action` o con `status` (`ASSIGNED`/`ASIGNADA`, `IN_PROGRESS`/`EN_PROCESO`, `RESOLVED`/`RESUELTA`, `CLOSED`/`CERRADA`), THE SYSTEM SHALL resolver la acción y validar en este orden: `404` ticket inexistente → `403` si `assertCanView` falla → `400` acción nula/inválida → `409` sin regla para `(estado actual, acción)` → `403` rol/permiso/propiedad.
3. THE SYSTEM SHALL aceptar el rol requerido de la regla o el permiso granular equivalente: `TICKET_ASSIGN` para `ASSIGN`/`REASSIGN`, `TICKET_STATUS_UPDATE` para `START_PROGRESS`/`RESOLVE`, `TICKET_CLOSE` para `CONFIRM_CLOSE`; `ADMIN` siempre cumple el rol.
4. IF la regla exige `mustBeApplicant` y el principal no es el solicitante, o `mustBeAssignedTechnician` y no es el técnico asignado, THEN THE SYSTEM SHALL responder `403`.
5. WHEN la acción es `ASSIGN` o `REASSIGN`, THE SYSTEM SHALL exigir `technicianUsername`, sincronizar `TechnicianProfile` y registrar `TicketAssignmentLog` igual que REQ-03.
6. WHEN la acción es `RESOLVE`, THE SYSTEM SHALL decrementar `activeTicketsCount` del técnico asignado (mínimo 0).
7. WHEN una transición se aplica, THE SYSTEM SHALL registrar `StatusHistory` (`ASSIGNMENT`, `STATUS_TRANSITION` o `CLOSURE`) y responder `200` con `StateTransitionResponse`.
8. IF se pide `ASSIGNED → RESOLVED` u otra transición sin regla, THEN THE SYSTEM SHALL responder `409`.

### REQ-05: Comentarios públicos e internos
**User Story:** Como participante de un ticket, quiero comentar públicamente o dejar notas internas, para coordinar la atención sin exponer información sensible al solicitante.
#### Acceptance Criteria
1. WHEN un participante autorizado envía `POST /api/tickets/{ticketId}/comments` con `content` no vacío, THE SYSTEM SHALL guardar el comentario (visibilidad por defecto `PUBLIC`) y responder `201` con `CommentResponse`.
2. IF el ticket está `CLOSED`, THEN THE SYSTEM SHALL responder `400`.
3. THE SYSTEM SHALL permitir publicar a `ADMIN`, al técnico asignado y al solicitante (con rol `USER` o autoridad `COMMENT_CREATE`/`COMMENT_READ`); IF otro principal intenta comentar, THEN `403`.
4. IF un principal que no es `ADMIN` ni técnico asignado publica con `visibility = INTERNAL`, THEN THE SYSTEM SHALL responder `403`.
5. WHEN se invoca `GET /api/tickets/{ticketId}/comments`, THE SYSTEM SHALL devolver los comentarios en orden cronológico ascendente.
6. WHILE el lector no sea `ADMIN` ni técnico asignado, THE SYSTEM SHALL ocultar los comentarios `INTERNAL`.
7. THE SYSTEM SHALL permitir leer comentarios `PUBLIC` a principales con `TICKET_READ_ALL` o con `TICKET_READ_ASSIGNED` sobre tickets asignados a ellos.

### REQ-06: Historial y métricas
**User Story:** Como usuario de Service Desk, quiero ver el historial inmutable del ticket y métricas de mi alcance, para auditar y medir la atención.
#### Acceptance Criteria
1. WHEN un principal que puede ver el ticket invoca `GET /api/tickets/{ticketId}/history`, THE SYSTEM SHALL devolver `StatusHistoryResponse` ordenado por `changedAt` ascendente con desempate por `id` ascendente.
2. THE SYSTEM SHALL no exponer endpoints de modificación o borrado del historial.
3. WHEN se invoca `GET /api/dashboard/stats` o `GET /api/reports/summary`, THE SYSTEM SHALL devolver `DashboardMetricsResponse` con conteos por estado según alcance: `ADMIN`/`REPORT_READ` global; `TECHNICIAN`/`TICKET_READ_ASSIGNED` asignados con `openTickets = 0`; `USER`/`TICKET_READ_OWN` propios.
4. IF el principal no tiene ninguno de esos roles o permisos, THEN THE SYSTEM SHALL responder `403`.
5. WHEN un `ADMIN` invoca `GET /api/technicians` o `GET /api/users/technicians`, THE SYSTEM SHALL listar todos los técnicos con su `TechnicianResponse`.

### REQ-07: Interfaz Web Components de tickets
**User Story:** Como usuario de cada rol, quiero vistas claras y seguras para operar tickets, para trabajar sin errores ni riesgos de inyección.
#### Acceptance Criteria
1. WHEN `<sd-user-portal mode="create-ticket">` se monta, THE SYSTEM SHALL mostrar el formulario de creación validando título (5–150) y descripción (10–2000) antes de enviar y mostrando errores del backend inline.
2. WHEN `<sd-user-portal mode="my-tickets">` se monta, THE SYSTEM SHALL listar los tickets propios con pestañas `ALL`, `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, buscador `#mt-search` y modal `#mt-modal` con edición inline en `OPEN`, botón `CONFIRM_CLOSE` solo en `RESOLVED`, comentarios `PUBLIC` e historial (mostrando `"Inicio"` si `previousStatus == null`).
3. WHEN `<sd-assigned-tickets>` se monta, THE SYSTEM SHALL mostrar pestañas `ALL`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, buscador `#search-input`, modal `#ticket-modal`, acciones `START_PROGRESS` (en `ASSIGNED`) y `RESOLVE` (en `IN_PROGRESS`) en `#lifecycle-actions`, comentarios `PUBLIC`/`INTERNAL` e historial.
4. WHEN `<sd-ticket-assign>` se monta, THE SYSTEM SHALL ofrecer tickets `OPEN`/`ASSIGNED` etiquetados `[Sin asignar]`/`[Asignado a ...]`, técnicos de `/api/technicians/available` con carga y especialidad, y enviar a `/assign` o `/reassign` según estado.
5. WHEN `<sd-ticket-list>` se monta, THE SYSTEM SHALL mostrar la tabla global con insignias de estado `--open`, `--assigned`, `--in-progress`, `--resolved`, `--closed`.
6. WHEN se renderizan los dashboards (`revenue-chart.js`, `technician-dashboard.js`, `user-dashboard.js`), THE SYSTEM SHALL graficar solo incidencias reales del año actual agrupadas por mes con tooltip interactivo.
7. WHILE el ticket esté `CLOSED`, THE SYSTEM SHALL ocultar el formulario de comentarios.
8. THE SYSTEM SHALL abrir diálogos con `if (!dialog.open) dialog.showModal()`, mostrar errores inline sin `alert()` y escapar con `escapeHtml()` toda interpolación en `innerHTML`.

### REQ-08: Componentes UI de tickets (detalle)
**User Story:** Como administrador, técnico o usuario, quiero que cada vista de tickets se comporte de forma predecible y segura frente a la API real, para operar incidencias sin datos simulados ni riesgos de inyección.
#### Acceptance Criteria
1. WHEN `<sd-ticket-assign>` se monta, THE SYSTEM SHALL cargar `GET /api/tickets` y `GET /api/technicians/available`, ofrecer solo tickets `OPEN` (`[Sin asignar]`) y `ASSIGNED` (`[Asignado a <técnico>]`) y listar los técnicos ordenados por `activeTicketsCount` ascendente mostrando carga y especialidad.
2. WHEN el ticket seleccionado en `<sd-ticket-assign>` está `OPEN`, THE SYSTEM SHALL enviar `PUT /api/tickets/{id}/assign`; WHEN está `ASSIGNED`, THE SYSTEM SHALL exigir una justificación de 1 a 300 caracteres y enviar `PUT /api/tickets/{id}/reassign`.
3. IF `PUT /api/tickets/{id}/assign` responde `400`, THEN THE SYSTEM SHALL recargar el ticket con `GET /api/tickets/{id}` y, si ya está `ASSIGNED`, reintentar una sola vez con `reassign`; en cualquier otro caso SHALL mostrar el error inline sin reintentar.
4. WHEN `<sd-ticket-list>` se monta, THE SYSTEM SHALL pintar la tabla de tickets del alcance del principal con insignias `--open`, `--assigned`, `--in-progress`, `--resolved`, `--closed` y etiquetas en español de categoría, prioridad y estado.
5. WHEN `<sd-technician-dashboard>` se monta, THE SYSTEM SHALL mostrar KPIs de `GET /api/dashboard/stats`, la curva "Rendimiento Técnico" del año actual y la cola de tickets asignados ordenada por prioridad.
6. WHEN `<sd-assigned-tickets>` se monta, THE SYSTEM SHALL listar los tickets asignados con pestañas `ALL`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, buscador `#search-input` y método público `setFilter(status)`.
7. WHEN se abre `#ticket-modal` en `<sd-assigned-tickets>`, THE SYSTEM SHALL ofrecer en `#lifecycle-actions` `START_PROGRESS` solo en `ASSIGNED` y `RESOLVE` solo en `IN_PROGRESS`, permitir comentarios `PUBLIC` e `INTERNAL` y mostrar el historial con `"Inicio"` cuando `previousStatus` es `null`.
8. WHEN `<sd-user-dashboard>` se monta, THE SYSTEM SHALL mostrar los KPIs propios, la curva "Flujo de Mis Solicitudes" del año actual y las solicitudes recientes.
9. WHEN `<sd-user-portal mode="create-ticket">` se monta, THE SYSTEM SHALL mostrar contadores `N / 150` y `N / 2000`, validar título (5–150) y descripción (10–2000) antes de enviar `POST /api/tickets` y pintar `fieldErrors` del backend bajo cada campo.
10. WHEN `<sd-user-portal mode="my-tickets">` se monta, THE SYSTEM SHALL listar los tickets propios con pestañas `ALL`, `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED` y buscador `#mt-search`, y reaccionar al cambio del atributo observado `mode`.
11. WHEN se abre `#mt-modal` sobre un ticket `OPEN` sin técnico, THE SYSTEM SHALL permitir la edición inline y enviar `PUT /api/tickets/{id}` convirtiendo categoría y prioridad al alias de la API (`REDES→NETWORK`, `ACCESOS→ACCESS`, `OTROS→OTHER`, `BAJA→LOW`, `MEDIA→MEDIUM`, `ALTA→HIGH`, `CRITICA→CRITICAL`); IF el ticket tiene técnico o no está `OPEN`, THEN THE SYSTEM SHALL mostrarlo en solo lectura.
12. WHILE el ticket abierto en `#mt-modal` esté `RESOLVED`, THE SYSTEM SHALL mostrar el botón `CONFIRM_CLOSE`, que envía `POST /api/tickets/{id}/transitions` con `{ action: "CONFIRM_CLOSE" }`.
13. THE SYSTEM SHALL filtrar en `<sd-user-portal>` cualquier comentario con `visibility = INTERNAL` aunque la API lo devuelva, y SHALL publicar los comentarios del solicitante siempre como `PUBLIC`.
14. WHILE el ticket abierto en `#ticket-modal` o `#mt-modal` esté `CLOSED`, THE SYSTEM SHALL ocultar el formulario de comentarios.
15. WHEN `modules/superadmin-dashboard.js` monta `RevenueChart` sobre `#revenue-chart-template`, THE SYSTEM SHALL mostrar 4 KPIs (Abiertos, En Proceso / Asignados, Resueltos / Cerrados, Tasa de Resolución) calculados con `GET /api/dashboard/stats`.
16. WHEN se dibuja cualquier curva (`RevenueChart`, `<sd-technician-dashboard>`, `<sd-user-dashboard>`), THE SYSTEM SHALL generar un SVG en cliente con 12 puntos `Ene`–`Dic` del año actual contando el `createdAt` real de `GET /api/tickets`, sin datos simulados, con cada punto enfocable (`tabindex="0"`) y un tooltip `data-chart-tooltip` que sigue al puntero y al foco.
17. THE SYSTEM SHALL ordenar las prioridades con equivalencia ES/EN (`CRITICA`/`CRITICAL` 0, `ALTA`/`HIGH` 1, `MEDIA`/`MEDIUM` 2, `BAJA`/`LOW` 3) sin distinguir mayúsculas.
18. THE SYSTEM SHALL escapar con `escapeHtml()` todo valor interpolado en `innerHTML` y codificar con `encodeURIComponent()` todo parámetro de ruta (`id`, `username`).
19. THE SYSTEM SHALL presentar en cada componente que carga datos los estados `loading` ("Cargando..." con `aria-busy="true"`), `empty` (`role="status"`), `error` (`role="alert"` con botón **Reintentar**) y `data`.
