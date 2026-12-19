# Design Document — Ticket Lifecycle and Assignment

## Overview

El módulo de tickets de **Service Desk** se compone de siete submódulos en
`com.servicedesk.api.modules`: `ticket`, `assignment`, `lifecycle`, `comment`,
`statushistory`, `technician` y `dashboard`. Cada uno sigue la estructura
`controller / dto / entity / enums / mapper / repository / service`. Los registros de auditoría
se escriben en la misma transacción del caso de uso (`Propagation.MANDATORY`) y las operaciones
que cambian estado bloquean el ticket con `PESSIMISTIC_WRITE`.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Frontend (Service Desk)"]
    Pages["12 páginas HTML"] --> WC["Web Components sd-*"]
    WC --> Services["Scripts/services/*.service.js"]
    Services --> Http["config/http-client.js"]
  end
  Http -- "Bearer JWT / JSON" --> Filter["JwtFilter"]
  subgraph API["backend (Spring Boot 4.1.1, :8051)"]
    Filter --> Ctl["Controllers + @PreAuthorize"]
    Ctl --> Svc["Services @Transactional"]
    Svc --> Policy["TicketAccessPolicy"]
    Svc --> Repo["Spring Data JPA repositories"]
    Svc --> Audit["StatusHistoryService / AssignmentLogService (MANDATORY)"]
    Audit --> Repo
  end
  Repo --> DB[("PostgreSQL servicedesk")]
```

## Ticket state machine

```mermaid
stateDiagram-v2
  [*] --> OPEN: POST /api/tickets (CREATION)
  OPEN --> ASSIGNED: ASSIGN (ADMIN / TICKET_ASSIGN)
  ASSIGNED --> ASSIGNED: REASSIGN (ADMIN / TICKET_ASSIGN)
  ASSIGNED --> IN_PROGRESS: START_PROGRESS (técnico asignado)
  IN_PROGRESS --> RESOLVED: RESOLVE (técnico asignado, activeTicketsCount - 1)
  RESOLVED --> CLOSED: CONFIRM_CLOSE (solicitante, CLOSURE)
  CLOSED --> [*]
```

Las reglas viven en `ticket_lifecycle_rules` y las crea `LifecycleRuleInitializer`
(`ApplicationRunner`, idempotente):

| current_status | action | target_status | required_role | must_be_applicant | must_be_assigned_technician | permiso granular |
|---|---|---|---|---|---|---|
| OPEN | ASSIGN | ASSIGNED | ADMIN | false | false | TICKET_ASSIGN |
| ASSIGNED | REASSIGN | ASSIGNED | ADMIN | false | false | TICKET_ASSIGN |
| ASSIGNED | START_PROGRESS | IN_PROGRESS | TECHNICIAN | false | true | TICKET_STATUS_UPDATE |
| IN_PROGRESS | RESOLVE | RESOLVED | TECHNICIAN | false | true | TICKET_STATUS_UPDATE |
| RESOLVED | CONFIRM_CLOSE | CLOSED | USER | true | false | TICKET_CLOSE |

## Data model

```mermaid
erDiagram
  USER ||--o{ TICKETS : "applicant"
  USER ||--o{ TICKETS : "technician (nullable)"
  USER ||--o| TECHNICIAN_PROFILES : "MapsId username"
  TICKETS ||--o{ TICKET_ASSIGNMENT_LOGS : "ticket_id"
  TICKETS ||--o{ TICKET_STATUS_HISTORY : "ticket_id"
  TICKETS ||--o{ TICKET_COMMENTS : "ticket_id"
  USER ||--o{ TICKET_COMMENTS : "author"
  TICKETS {
    bigint id PK
    varchar title "150"
    text description
    varchar category
    varchar priority
    varchar status
    varchar applicant_username FK "NOT NULL"
    varchar technician_username FK "NULL"
    timestamp created_at
    timestamp updated_at
  }
  TECHNICIAN_PROFILES {
    varchar username PK,FK
    varchar availability_status
    int active_tickets_count
    varchar specialty "100, NULL"
    timestamp last_assigned_at "NULL"
  }
  TICKET_ASSIGNMENT_LOGS {
    bigint id PK
    bigint ticket_id FK
    varchar previous_technician "NULL"
    varchar new_technician "NOT NULL"
    varchar assigned_by "NOT NULL"
    varchar assignment_type "NOT NULL"
    varchar justification "300, NULL"
    timestamp assigned_at "NOT NULL"
  }
  TICKET_LIFECYCLE_RULES {
    bigint id PK
    varchar current_status
    varchar target_status
    varchar action
    varchar required_role "NOT NULL"
    boolean must_be_applicant
    boolean must_be_assigned_technician
  }
  TICKET_STATUS_HISTORY {
    bigint id PK
    bigint ticket_id FK
    varchar previous_status "NULL en CREATION"
    varchar new_status "NOT NULL"
    varchar changed_by_username "NOT NULL"
    varchar action_type
    timestamp changed_at "NOT NULL"
  }
  TICKET_COMMENTS {
    bigint id PK
    bigint ticket_id FK
    varchar author_username FK
    text content
    varchar visibility
    timestamp created_at "NOT NULL"
  }
```

Índices: `idx_ticket_status`, `idx_ticket_applicant`, `idx_ticket_technician`,
`idx_history_ticket_changed (ticket_id, changed_at)`, `idx_comment_ticket_created (ticket_id, created_at)`;
único `uk_lifecycle_transition (current_status, target_status, action)`.

## Components and Interfaces

### Enums

- `TicketCategory`: `HARDWARE, SOFTWARE, REDES, ACCESOS, OTROS, NETWORK, ACCESS, OTHER`; `canonical()`
  devuelve el valor en español; `@JsonCreator fromString` normaliza (`NETWORK→REDES`, `ACCESS→ACCESOS`, `OTHER→OTROS`).
- `TicketPriority`: `BAJA, MEDIA, ALTA, CRITICA, LOW, MEDIUM, HIGH, CRITICAL`; normaliza
  (`LOW→BAJA`, `MEDIUM→MEDIA`, `HIGH→ALTA`, `CRITICAL`/`CRÍTICA→CRITICA`).
- `TicketStatus`, `TransitionAction`, `StatusHistoryAction (CREATION, ASSIGNMENT, STATUS_TRANSITION, CLOSURE)`,
  `AssignmentType (INITIAL, REASSIGNMENT)`, `CommentVisibility (PUBLIC, INTERNAL)`,
  `TechnicianAvailabilityStatus (AVAILABLE, BUSY, ON_LEAVE, OFFLINE)`.
- `EnumConverterConfig` registra `Converter<String, TicketCategory>`, `Converter<String, TicketPriority>`
  y `Converter<String, TicketStatus>` para `@RequestParam`.

### Endpoints y contratos

| Método | Ruta | Autorización | Request | Response | Códigos |
|---|---|---|---|---|---|
| POST | `/api/tickets` | `hasRole('USER') or hasAuthority('TICKET_CREATE')` | `TicketCreateRequest` | `TicketResponse` | 201, 400, 401, 403 |
| GET | `/api/tickets?status&priority&category` | `isAuthenticated()` + alcance | — | `TicketResponse[]` | 200, 400, 401 |
| GET | `/api/tickets/{id}` | `isAuthenticated()` + `assertCanView` | — | `TicketResponse` | 200, 403, 404 |
| PUT | `/api/tickets/{id}` | `hasRole('USER') or hasAuthority('TICKET_UPDATE_OWN')` | `TicketUpdateRequest` | `TicketResponse` | 200, 400, 403, 404, 409 |
| PUT, PATCH | `/api/tickets/{ticketId}/assign` | `hasRole('ADMIN')` | `TicketAssignRequest` | `TicketAssignmentResponse` | 200, 400, 403, 404 |
| PUT | `/api/tickets/{ticketId}/reassign` | `hasRole('ADMIN')` | `TicketReassignRequest` | `TicketAssignmentResponse` | 200, 400, 403, 404 |
| POST | `/api/tickets/{ticketId}/transitions` | `isAuthenticated()` + reglas | `StateTransitionRequest` | `StateTransitionResponse` | 200, 400, 403, 404, 409 |
| PATCH | `/api/tickets/{ticketId}/status` | ídem | `StateTransitionRequest` | `StateTransitionResponse` | ídem |
| GET | `/api/tickets/{ticketId}/comments` | `isAuthenticated()` | — | `CommentResponse[]` | 200, 403, 404 |
| POST | `/api/tickets/{ticketId}/comments` | `isAuthenticated()` | `CommentCreateRequest` | `CommentResponse` | 201, 400, 403, 404 |
| GET | `/api/tickets/{ticketId}/history` | `isAuthenticated()` + `assertCanView` | — | `StatusHistoryResponse[]` | 200, 403, 404 |
| GET | `/api/technicians`, `/api/users/technicians` | `hasRole('ADMIN')` | — | `TechnicianResponse[]` | 200, 403 |
| GET | `/api/technicians/available` | `hasRole('ADMIN')` | — | `TechnicianAvailabilityResponse[]` | 200, 403 |
| PATCH | `/api/technicians/{username}` | `hasRole('ADMIN')` | `TechnicianProfileUpdateRequest` | `TechnicianResponse` | 200, 400, 403, 404 |
| GET | `/api/dashboard/stats`, `/api/reports/summary` | `isAuthenticated()` + alcance | — | `DashboardMetricsResponse` | 200, 403 |

### DTOs (records)

```text
TicketCreateRequest / TicketUpdateRequest { title: @NotBlank @Size(5,150), description: @NotBlank @Size(10,2000),
                                            category: @NotNull TicketCategory, priority: @NotNull TicketPriority }
TicketAssignRequest      { technicianUsername: @NotBlank }
TicketReassignRequest    { technicianUsername: @NotBlank, justification: @NotBlank @Size(max=300) }
StateTransitionRequest   { action: TransitionAction?, technicianUsername: String?, status: String? }
CommentCreateRequest     { content: @NotBlank @Size(max=4000), visibility: CommentVisibility? (PUBLIC) }
TechnicianProfileUpdateRequest { availabilityStatus: TechnicianAvailabilityStatus?, specialty: @Size(max=100) }

TicketResponse           { id, title, description, category, priority, status, applicantUsername,
                           technicianUsername, createdAt, updatedAt }
StateTransitionResponse  { ticketId, action, previousStatus, newStatus, technicianUsername, changedBy, changedAt }
TicketAssignmentResponse { id, ticketId, previousTechnician, newTechnician, assignedBy, assignmentType,
                           justification, assignedAt, status }
CommentResponse          { id, ticketId, content, authorUsername, visibility, createdAt }
StatusHistoryResponse    { id, ticketId, previousStatus, newStatus, changedBy, action, changedAt }
TechnicianResponse       { username, specialty, availabilityStatus, activeTicketsCount, lastAssignedAt }
TechnicianAvailabilityResponse { username, specialty, activeTicketsCount }
DashboardMetricsResponse { totalTickets, openTickets, assignedTickets, inProgressTickets, resolvedTickets, closedTickets }
```

### Services

- `TicketService`: `create`, `list(filters)`, `get`, `update`. Usa `TicketSpecifications`
  (`hasStatus`, `hasPriority`, `hasCategory`, `applicantIs`, `technicianIs`) y `Sort.by(DESC, "createdAt")`.
- `TicketAccessPolicy`: `isAdmin`, `canReadAll`, `isApplicant`, `isAssignedTechnician`, `assertCanView`.
- `TicketAssignmentService`: `assign`, `reassign`. Ambos `@Transactional`, `findForUpdate` y
  delegan carga en `TechnicianProfileService.incrementLoad/decrementLoad` y auditoría en
  `AssignmentLogService.record` y `StatusHistoryService.record` (`MANDATORY`).
- `TicketLifecycleService.transition`: aplica el orden de validación estricto (404 → 403 vista → 400 → 409 → 403 regla).
  `ASSIGN`/`REASSIGN` reutilizan la misma lógica de carga y log que `TicketAssignmentService`.
- `CommentService`: `list`, `create` con reglas de visibilidad.
- `StatusHistoryService`: `record` (`MANDATORY`) y `list` (`findByTicketIdOrderByChangedAtAscIdAsc`).
- `TechnicianProfileService`: `ensureProfile`, `deleteProfile`, `incrementLoad`, `decrementLoad`,
  `list`, `available`, `update`.
- `DashboardService.metrics`: calcula conteos por estado con `DashboardScope` (`model`).

## Error Handling

`ApiExceptionHandler` convierte excepciones en JSON:

```json
{ "status": 400, "error": "Bad Request", "message": "La solicitud contiene errores de validación",
  "path": "/api/tickets", "timestamp": "2026-01-01T10:00:00Z", "errors": { "title": "..." } }
```

`401` y `403` de seguridad usan el mismo formato desde `SecurityConfig`.

## Frontend design

```mermaid
flowchart LR
  Page["Página HTML"] --> WC["Web Component sd-* (Shadow DOM)"]
  WC --> Svc["Servicio JS (ticket.service.js / technician.service.js)"]
  Svc --> Http["config/http-client.js (apiRequest, ApiError)"]
  Http -- "Bearer authToken / JSON" --> Api["API REST :8051"]
```

- **Shadow DOM:** cada componente `sd-*` llama `attachShadow({ mode: "open" })` y
  `await attachStyles(this.shadowRoot, "<archivo>.css")` antes de pintar (contrato abajo).
- **Servicios:** `ticket.service.js` (`listTickets`, `getTicketById`, `createTicket`, `updateTicket`,
  `transitionTicket`, `assignTicket`, `reassignTicket`, `getTicketComments`, `addTicketComment`,
  `getTicketHistory`, `getDashboardStats`); `technician.service.js` (`listTechnicians`,
  `listAvailableTechnicians`, `updateTechnicianProfile`, `deleteTechnician`). Todas las funciones
  llaman a `apiRequest()` y codifican los parámetros de ruta con `encodeURIComponent()`.
- **Errores:** `apiRequest()` lanza `ApiError { status, message, fieldErrors, payload }`; los componentes
  pintan `message` y `fieldErrors` en zonas `role="alert"`. `401` limpia la sesión y redirige a `./index.html`.

### Contrato de `attachStyles()`

```js
const BASE = new URL("../../stylesheet/", import.meta.url);
export function attachStyles(root, componentCss) {
  const hrefs = ["main.css", "components/shadow-theme.css", `components/${componentCss}`];
  return Promise.all(hrefs.map((h) => new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL(h, BASE).href;
    link.addEventListener("load", resolve, { once: true });
    link.addEventListener("error", resolve, { once: true });
    root.append(link);
  }))).then(() => undefined);
}
```

- Inyecta `main.css`, `components/shadow-theme.css` y `components/<archivo>.css` dentro de la sombra.
- La `Promise` se resuelve cuando cada hoja dispara `load` o `error`; el componente pinta después,
  sin FOUC, y un CSS ausente no bloquea la vista.
- El argumento es solo el nombre del archivo en `stylesheet/components/` con exact-case,
  por ejemplo `attachStyles(this.shadowRoot, "ticket-list.css")`.
### Estados visuales

| Estado | Marcado | Texto (es) |
|---|---|---|
| loading | `<div class="state" aria-busy="true">` | "Cargando..." |
| empty | `<div class="state" role="status">` | mensaje del recurso ("No hay tickets para mostrar.") |
| error | `<div class="notice notice--error" role="alert">` + `button[data-action="retry"]` | `escapeHtml(err.message)` + "Reintentar" |
| data | contenido del componente | — |

### Modales de tickets

| Selector | Dueño | Acciones por estado | Comentarios | Historial |
|---|---|---|---|---|
| `#ticket-modal` | `sd-assigned-tickets` | `START_PROGRESS` en `ASSIGNED`; `RESOLVE` en `IN_PROGRESS` (en `#lifecycle-actions`) | `PUBLIC` e `INTERNAL`; formulario oculto en `CLOSED` | `"Inicio"` si `previousStatus == null` |
| `#mt-modal` | `sd-user-portal` | edición inline solo en `OPEN` sin técnico (`PUT /api/tickets/{id}` con alias EN); `CONFIRM_CLOSE` en `RESOLVED` | solo `PUBLIC` (los `INTERNAL` se filtran en cliente); formulario oculto en `CLOSED` | `"Inicio"` si `previousStatus == null` |

Ambos modales abren con `if (!dialog.open) dialog.showModal()`, cierran por backdrop salvo durante
un envío, bloquean `Escape` mientras hay una petición en curso y muestran errores inline (`role="alert"`).

### Asignación en `sd-ticket-assign`

- Técnicos de `GET /api/technicians/available` ordenados por `activeTicketsCount` ascendente.
- `OPEN` → `assignTicket(id, technicianUsername)`; `ASSIGNED` → `reassignTicket(id, technicianUsername, justification)`.
- Si `assignTicket` responde `400`: `getTicketById(id)`; si el ticket ya está `ASSIGNED`, un único
  reintento con `reassignTicket`; si no, error inline.
- Prioridades ordenadas con `PRIORITY_ORDER` ES/EN (`CRITICA`/`CRITICAL` 0 … `BAJA`/`LOW` 3).

### Seguridad y gráficas

- **Seguridad:** `escapeHtml()` en toda interpolación; `encodeURIComponent()` en parámetros de ruta;
  `if (!dialog.open) dialog.showModal()`; sin `alert()`, `confirm()` ni `prompt()`.
- **Gráficas:** SVG generado en cliente con 12 puntos (`Ene`–`Dic` del año actual) contando
  `createdAt` reales de `GET /api/tickets`, sin datos simulados; cada punto es enfocable
  (`tabindex="0"`) y el tooltip `data-chart-tooltip` sigue al puntero/foco. `RevenueChart` se monta
  sobre `#revenue-chart-template` con 4 KPIs de `GET /api/dashboard/stats`.

## Testing Strategy

Pruebas de integración en `ServiceDeskApplicationTests` (`@SpringBootTest(RANDOM_PORT)`, perfil `test`,
H2 en modo PostgreSQL, `java.net.http.HttpClient` + `ObjectMapper`). Casos `CP-05`–`CP-22` cubren
creación, aislamiento, asignación, edición, transiciones válidas e inválidas, comentarios, métricas,
técnicos, carga `activeTicketsCount` y filtros ES/EN.
