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

- **Shadow DOM:** cada componente `sd-*` llama `attachShadow({ mode: "open" })` y
  `await attachStyles(this.shadowRoot, "components/<archivo>.css")` antes de pintar; `attachStyles`
  inyecta `main.css`, `components/shadow-theme.css` y la hoja propia resolviendo rutas con
  `import.meta.url` y resuelve la `Promise` cuando todas cargan (sin FOUC).
- **Estados:** `loading` (esqueleto/aviso), `empty` (mensaje), `error` (aviso inline con botón *Reintentar*).
- **Servicios:** `ticket.service.js` (`listTickets`, `getTicket`, `createTicket`, `updateTicket`,
  `assignTicket`, `reassignTicket`, `transitionTicket`, `listComments`, `addComment`, `getHistory`,
  `getDashboardStats`); `technician.service.js` (`listTechnicians`, `listAvailableTechnicians`,
  `updateTechnicianProfile`, `deleteTechnician`).
- **Errores:** `http-client.js` lanza `ApiError { status, message, fieldErrors }`; los componentes
  pintan `message` y `fieldErrors` en zonas `role="alert"`. `401` limpia la sesión y redirige a `./index.html`.
- **Seguridad:** `escapeHtml()` en toda interpolación; `if (!dialog.open) dialog.showModal()`; sin `alert()`.
- **Gráficas:** SVG generado en cliente con 12 puntos (`Ene`–`Dic` del año actual) contando
  `createdAt` reales; tooltip `data-chart-tooltip` que sigue al puntero/foco.

## Testing Strategy

Pruebas de integración en `ServiceDeskApplicationTests` (`@SpringBootTest(RANDOM_PORT)`, perfil `test`,
H2 en modo PostgreSQL, `java.net.http.HttpClient` + `ObjectMapper`). Casos `CP-05`–`CP-22` cubren
creación, aislamiento, asignación, edición, transiciones válidas e inválidas, comentarios, métricas,
técnicos, carga `activeTicketsCount` y filtros ES/EN.
