# Implementation Plan — Ticket Lifecycle and Assignment

- [ ] 1. Implementar entidad, repositorio y servicio de ciclo de vida
  _Pendiente: código presente en `backend/src/main` (compila con 0 warnings), pero sin pruebas JUnit en `backend/src/test/java` (`./gradlew clean test` → `:test NO-SOURCE`)_
  - [ ] 1.1 Crear `Ticket`, `LifecycleRule`, `StatusHistory` y `LifecycleRuleInitializer`
    _Requirements: REQ-01, REQ-04_
  - [ ] 1.2 Crear enums `TicketCategory`, `TicketPriority` (ES/EN con `@JsonCreator fromString`), `TicketStatus`, `TransitionAction`, `StatusHistoryAction` y `EnumConverterConfig` para `@RequestParam`
    _Requirements: REQ-01, REQ-02_
  - [ ] 1.3 Crear `TicketRepository` con `findForUpdate` (`PESSIMISTIC_WRITE`) y `JpaSpecificationExecutor`, más `TicketSpecifications`
    _Requirements: REQ-02, REQ-03, REQ-04_
  - [ ] 1.4 Implementar `TicketLifecycleService.transition` con orden 404 → 403 vista → 400 → 409 → 403 regla, permisos granulares y propiedad
    _Requirements: REQ-04_
  - [ ] 1.5 Exponer `POST /api/tickets/{ticketId}/transitions` y `PATCH /api/tickets/{ticketId}/status` aceptando `action` o `status` ES/EN
    _Requirements: REQ-04_

- [ ] 2. Implementar creación, consulta y edición de tickets
  _Pendiente: código presente en `backend/src/main` (compila con 0 warnings), pero sin pruebas JUnit en `backend/src/test/java` (`./gradlew clean test` → `:test NO-SOURCE`)_
  - [ ] 2.1 Crear DTOs `TicketCreateRequest`, `TicketUpdateRequest`, `TicketResponse` con Bean Validation exacta
    _Requirements: REQ-01, REQ-02_
  - [ ] 2.2 Implementar `TicketAccessPolicy.assertCanView` y alcance de listado (`ADMIN`/`TICKET_READ_ALL`, `TECHNICIAN`/`TICKET_READ_ASSIGNED`, solicitante)
    _Requirements: REQ-02_
  - [ ] 2.3 Implementar `TicketService` (`create` con historial `CREATION`, `list` con filtros, `get`, `update` con 403/409) y `TicketController`
    _Requirements: REQ-01, REQ-02_

- [ ] 3. Implementar asignación, reasignación y perfiles técnicos
  _Pendiente: código presente en `backend/src/main` (compila con 0 warnings), pero sin pruebas JUnit en `backend/src/test/java` (`./gradlew clean test` → `:test NO-SOURCE`)_
  - [ ] 3.1 Crear `TechnicianProfile` (`@MapsId`, `@Builder.Default activeTicketsCount = 0`), `TechnicianAvailabilityStatus` y `TechnicianProfileRepository`
    _Requirements: REQ-03_
  - [ ] 3.2 Crear `TicketAssignmentLog`, `AssignmentType` y `AssignmentLogService.record` (`Propagation.MANDATORY`)
    _Requirements: REQ-03, REQ-04_
  - [ ] 3.3 Implementar `TicketAssignmentService.assign/reassign` con bloqueo pesimista, validación de rol `TECHNICIAN` y sincronización de `activeTicketsCount`/`lastAssignedAt`
    _Requirements: REQ-03_
  - [ ] 3.4 Exponer `PUT|PATCH /assign`, `PUT /reassign` en `TicketAssignmentController`
    _Requirements: REQ-03_
  - [ ] 3.5 Exponer `TechnicianController` (`GET /`, `GET /available`, `PATCH /{username}`) con alias `/api/users/technicians`
    _Requirements: REQ-03, REQ-06_

- [ ] 4. Implementar comentarios, historial y métricas
  _Pendiente: código presente en `backend/src/main` (compila con 0 warnings), pero sin pruebas JUnit en `backend/src/test/java` (`./gradlew clean test` → `:test NO-SOURCE`)_
  - [ ] 4.1 Crear `Comment`, `CommentVisibility`, `CommentService` (bloqueo en `CLOSED`, reglas `INTERNAL`) y `CommentController`
    _Requirements: REQ-05_
  - [ ] 4.2 Implementar `StatusHistoryService.record` (`MANDATORY`) y `StatusHistoryController` con orden `changedAt, id` ascendente
    _Requirements: REQ-06_
  - [ ] 4.3 Implementar `DashboardService` + `DashboardController` (`/api/dashboard/stats`, `/api/reports/summary`) por alcance con `403` sin permisos
    _Requirements: REQ-06_

- [x] 5. Implementar frontend de tickets
  - [x] 5.1 Crear `ticket.service.js` y `technician.service.js` consumiendo todos los endpoints de tickets, asignación, transiciones, comentarios, historial, técnicos y métricas
    _Requirements: REQ-07_
  - [x] 5.2 Crear `<sd-user-portal>` con `mode="create-ticket"` y `mode="my-tickets"` (pestañas, `#mt-search`, `#mt-modal`, edición inline, `CONFIRM_CLOSE`, comentarios `PUBLIC`, historial "Inicio")
    _Requirements: REQ-07_
  - [x] 5.3 Crear `<sd-assigned-tickets>` con pestañas, `#search-input`, `#ticket-modal`, `#lifecycle-actions`, comentarios `PUBLIC`/`INTERNAL` e historial
    _Requirements: REQ-07_
  - [x] 5.4 Crear `<sd-ticket-assign>` y `<sd-ticket-list>` con insignias de estado
    _Requirements: REQ-07_
  - [x] 5.5 Crear dashboards `revenue-chart.js`, `<sd-technician-dashboard>`, `<sd-user-dashboard>` con curva SVG del año actual y tooltip
    _Requirements: REQ-06, REQ-07_

- [ ] 6. Pruebas de integración del ciclo de tickets
  _Pendiente: las clases de prueba no existen en `backend/src/test/java`; `./gradlew clean test` reporta `:test NO-SOURCE`_
  - [ ] 6.1 CP-05 a CP-10: creación `OPEN`, aislamiento por solicitante, asignación denegada a `USER`, asignación `ADMIN`, edición denegada a técnico, transición inválida `409`
    _Requirements: REQ-01, REQ-02, REQ-03, REQ-04_
  - [ ] 6.2 CP-11 a CP-16: ciclo completo + historial, comentarios en `CLOSED` (`400`), métricas en ambos alias, técnicos en ambos alias, JWT inválido (`401`)
    _Requirements: REQ-04, REQ-05, REQ-06_
  - [ ] 6.3 CP-17, CP-21 y CP-22: perfil técnico + disponibles, `activeTicketsCount` 0 → 1 → 0, filtros ES/EN y permisos granulares en rol personalizado
    _Requirements: REQ-02, REQ-03, REQ-04, REQ-06_

- [x] 7. Frontend de tickets — subtareas granulares
  - [x] 7.1 Servicios: `ticket.service.js` (`listTickets`, `getTicketById`, `createTicket`, `updateTicket`, `transitionTicket`, `assignTicket`, `reassignTicket`, `getTicketComments`, `addTicketComment`, `getTicketHistory`, `getDashboardStats`) y `technician.service.js` sobre `apiRequest()`/`ApiError`, con `encodeURIComponent()` en parámetros de ruta
    _Requirements: REQ-07, REQ-08_
  - [x] 7.2 `<sd-ticket-assign>`: tickets `OPEN`/`ASSIGNED` etiquetados, técnicos de `/api/technicians/available` por `activeTicketsCount` ascendente, justificación 1–300 en reasignación y fallback `400` en `assign` → `getTicketById` → un reintento con `reassign`
    _Requirements: REQ-03, REQ-07, REQ-08_
  - [x] 7.3 `<sd-ticket-list>`: tabla del alcance con insignias de estado y etiquetas ES de categoría, prioridad y estado
    _Requirements: REQ-07, REQ-08_
  - [x] 7.4 `<sd-assigned-tickets>`: pestañas, `#search-input`, `setFilter(status)` y modal `#ticket-modal` con `START_PROGRESS`/`RESOLVE` en `#lifecycle-actions`, comentarios `PUBLIC`/`INTERNAL` e historial con `"Inicio"`
    _Requirements: REQ-04, REQ-05, REQ-06, REQ-08_
  - [x] 7.5 `<sd-user-portal mode="create-ticket">`: contadores `N / 150` y `N / 2000`, validación 5–150 / 10–2000 y `fieldErrors` inline
    _Requirements: REQ-01, REQ-08_
  - [x] 7.6 `<sd-user-portal mode="my-tickets">`: pestañas, `#mt-search`, modal `#mt-modal` con edición inline solo en `OPEN` sin técnico (mapeo `REDES→NETWORK`, `BAJA→LOW`, ...), `CONFIRM_CLOSE` en `RESOLVED` y filtrado de comentarios `INTERNAL`
    _Requirements: REQ-02, REQ-04, REQ-05, REQ-08_
  - [x] 7.7 Ocultar el formulario de comentarios en `#ticket-modal` y `#mt-modal` cuando el ticket está `CLOSED`
    _Requirements: REQ-05, REQ-08_
  - [x] 7.8 `RevenueChart` sobre `#revenue-chart-template` con 4 KPIs, `<sd-technician-dashboard>` ("Rendimiento Técnico" + cola por prioridad ES/EN) y `<sd-user-dashboard>` ("Flujo de Mis Solicitudes"); curvas SVG `Ene`–`Dic` del año actual con datos reales y tooltip `data-chart-tooltip`
    _Requirements: REQ-06, REQ-08_
  - [x] 7.9 Estados `loading`/`empty`/`error` con **Reintentar**/`data` en cada componente y diálogos con `if (!dialog.open) dialog.showModal()`, errores inline sin `alert()`
    _Requirements: REQ-07, REQ-08_
  - [x] 7.10 Sanitización XSS: `escapeHtml()` en toda interpolación de `innerHTML`, verificada con búsqueda de `innerHTML` con `${` sin `escapeHtml`
    _Requirements: REQ-07, REQ-08_
  - [x] 7.11 Verificación: `node --check` sobre cada `frontend/Scripts/**/*.js` y validación exact-case de rutas en `<script>`, `<link>`, `import` y `attachStyles()`
    _Requirements: REQ-07, REQ-08_
