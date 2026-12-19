# Design Document

## Overview

El frontend de Service Desk es un sitio estático en `frontend/` servido en `http://localhost:5500`.
Consume los 34 endpoints lógicos de `http://localhost:8051` mediante módulos ES nativos,
12 Web Components `sd-*` con Shadow DOM abierto, `RevenueChart` y 11 modales `<dialog>`.
El trabajo se entrega en 7 hitos, cada uno con su commit Conventional Commits en inglés.

### Key decisions

| Decisión | Elección | Motivo |
|---|---|---|
| Ubicación de `escapeHtml()` | Exportada desde `utils/shadow-styles.js` | Respeta el inventario de 42 módulos JS (no existe `utils/escape-html.js`) |
| Patrones de validación | Solo en `validators/new-user.validator.js` | Una fuente para registro, alta, edición y cambio de clave (no existe `password.validator.js`) |
| Clasificación de roles | `homeForRole()` en `modules/sidebar-toggle.js`, importada por `main.js` | Una sola función evita ramas divergentes |
| Contrato del backend | Backend caído al planificar: se usan los controladores y DTOs de `backend/src` | Se reintenta `/v3/api-docs` por MCP `fetch` antes de escribir servicios |
| `logo-brand.png` | PNG generado localmente con un script de Node (`zlib`), sin dependencias | El inventario exige un raster y no hay herramientas de diseño |
| Pruebas | Propiedades con `node:test` en `tests/frontend/` + `node --check`, auditorías por búsqueda y pruebas UI↔API | Sin npm ni archivos de prueba dentro de `frontend/` |

Las referencias a `escape-html.js` y `password.validator.js` en steering y skills se corrigen al
inventario real durante el Hito 1.

## Architecture

```mermaid
flowchart LR
  Page["Página HTML (12)"] --> PageJs["main.js / pages/*.js / modules/*.js"]
  Page --> WC["Web Component sd-* (Shadow DOM)"]
  PageJs --> WC
  WC --> Styles["utils/shadow-styles.js (attachStyles, escapeHtml)"]
  WC --> Svc["services/*.service.js"]
  PageJs --> Svc
  Svc --> Http["config/http-client.js (apiRequest, ApiError)"]
  Http -- "Bearer authToken / JSON" --> Api["Backend API :8051"]
  Http -. "401" .-> Logout["sessionStorage.clear() → ./index.html"]
  Guard["modules/sidebar-toggle.js"] --> Session[("sessionStorage")]
  PageJs --> Session
```

### Hitos y commits

| Hito | Alcance | Commit |
|---|---|---|
| 1 | `.kiro/` | `docs(kiro): extend steering, specs, hooks, and skills for static frontend` |
| 2 | `Assets/`, `stylesheet/` | `feat(frontend-ui): add service desk svg assets and css design tokens` |
| 3 | config, constants, services, mappers, validators, utils, modules | `feat(frontend-core): add http client, session guard, validators, and api services` |
| 4 | `Scripts/components/` | `feat(frontend-components): implement shadow dom web components and modals` |
| 5 | 12 HTML, `main.js`, `pages/` | `feat(frontend-pages): build static html views and page entrypoints` |
| 6 | `README.md` | `docs(readme): document static frontend serving and kiro powers` |
| 7 | Auditoría | `chore(specs): sync frontend tasks and finalize audit` o `fix(frontend): ...` |

Nota de dependencias: `modules/sidebar-toggle.js` (Hito 3) importa `components/change-password-modal.js`
(Hito 4) de forma dinámica (`import()`) al pulsar el botón, para que el Hito 3 pase `node --check` solo.

## Components and Interfaces

### Capa base

| Módulo | API pública |
|---|---|
| `config/api.config.js` | `API_BASE_URL = "http://localhost:8051"`, `TOKEN_STORAGE_KEY = "authToken"`, `SESSION_KEYS` |
| `config/http-client.js` | `apiRequest(path, { method = "GET", body, token, query } = {})`, `class ApiError { status, message, fieldErrors, payload }`, `extractMessage(payload, status)` |
| `utils/shadow-styles.js` | `attachStyles(root, componentCss): Promise<void>`, `escapeHtml(value): string` |
| `utils/access-diff.js` | `diffAccess(original, edited) → { roleChanged, role, addPermissions[], removePermissions[] }` |
| `utils/user-page.utils.js` | `syncSessionHeader()`, `bindLogout()`, `initUserPage()` |
| `validators/new-user.validator.js` | `USERNAME_MIN`, `USERNAME_MAX`, `PASSWORD_MIN`, `EMAIL_PATTERN`, `PASSWORD_PATTERN`, `validateNewUser(data) → { valid, errors }`, `validatePassword(pwd, current)` |
| `mappers/user-view.mapper.js` | `toUserView(user, rolesCatalog)`, `toUserViews(users, rolesCatalog)` |
| `constants/messages.es.js` | `MESSAGES` (agrega `login`, `errors.byStatus`, `access`, `technicians`, `tickets`, `user`, `users`) |
| `constants/messages.tickets.es.js` | `CATEGORY_LABELS`, `PRIORITY_LABELS`, `PRIORITY_ORDER`, `STATUS_LABELS`, `TRANSITION_LABELS`, `toApiCategory()`, `toApiPriority()` con claves ES y EN |
| `modules/sidebar-toggle.js` | `homeForRole(role)`, `enforceSessionGuard()`, toggle del sidebar, logout global, botón `#header-change-pwd-btn` |
| `modules/login-form.js` | `readLoginPayload(identifier, password)` (rama `@` → `email`) |
| `modules/password-toggle.js` | `bindPasswordToggles(root)` con `icon-visibility.svg` |
| `modules/technician-nav.js` | Enrutado por hash y cabecera desde `sessionStorage` |
| `modules/superadmin-dashboard.js` | Monta `RevenueChart` sobre `#revenue-chart-template` |

### Clasificación de rol (única)

```js
export function homeForRole(role) {
  const r = String(role ?? "").trim().toUpperCase();
  if (r === "ADMIN" || r === "SUPERADMIN") return "superadmin.html";
  if (r === "TECHNICIAN" || r === "TECH" || r === "TECNICO") return "technician.html";
  return "user.html";
}
```

`main.js` define `getRedirectUrlForRole = (role) => "./" + homeForRole(role)`. Cada página declara
su portal con `<body data-portal="admin|technician|user">`; `enforceSessionGuard()` compara
`homeForRole(userRole)` con ese portal.

### Servicios y matriz de endpoints

| Servicio | Función | Endpoint |
|---|---|---|
| `main.js` | register / login / me | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| `change-password-modal.js` | changePassword | `POST /api/auth/change-password` |
| `user.service.js` | listUsers, createUser, updateUser, deleteUser, resetUserPassword, getUserPermissions | `GET /api/user/all`, `POST /api/user/add`, `PUT /api/user/update`, `DELETE /api/user/delete/{name}`, `POST /api/user/{username}/reset-password`, `GET /api/user/{username}/permissions` |
| `access.service.js` | assignRole, assignPermission, removePermission, applyAccessChanges | `POST /api/user/assignRole`, `POST /api/user/assignPermission`, `DELETE /api/user/{username}/permissions/{permission}` |
| `role.service.js` | listRoles, listAssignableRoles, createRole, addPermissionToRole, removePermissionFromRole, isProtectedRole | `GET /api/roles`, `POST /api/roles`, `PUT` y `DELETE /api/roles/{role}/permissions/{permission}` |
| `permission.service.js` | listPermissions (fallback 403, normaliza a `{ name }[]`), createPermission | `GET /api/permissions` → `GET /api/user/permissions`, `POST /api/permissions` |
| `ticket.service.js` | listTickets, getTicketById, createTicket, updateTicket, assignTicket, reassignTicket, transitionTicket, getTicketComments, addTicketComment, getTicketHistory, getDashboardStats | `GET /api/tickets?status&priority&category`, `POST /api/tickets`, `GET/PUT /api/tickets/{id}`, `PUT .../assign`, `PUT .../reassign`, `POST .../transitions`, `GET/POST .../comments`, `GET .../history`, `GET /api/dashboard/stats` |
| `technician.service.js` | listTechnicians, listAvailableTechnicians, updateTechnicianProfile, deleteTechnician | `GET /api/technicians`, `GET /api/technicians/available`, `PATCH /api/technicians/{username}`, `DELETE /api/user/delete/{name}` |

Total: 34 endpoints lógicos. Los alias del backend (`PATCH .../assign`, `PATCH .../status`,
`/api/users/technicians`, `/api/reports/summary`) no se consumen y se documentan como alias.
Todos los parámetros de ruta pasan por `encodeURIComponent()`.

### Web Components

| Elemento | Archivo / CSS | API pública | Página |
|---|---|---|---|
| `sd-change-password-modal` | `change-password-modal.js` / `change-password-modal.css` | `promptChangePassword({ token, username, currentPassword, voluntary }) → Promise<boolean>` | todas |
| `sd-user-list` | `user-list.js` / `user-list.css` | `reload()`, `notify(message)`; emite `user-add-requested` | newuser |
| `sd-user-form-modal` | `user-form-modal.js` / `user-form-modal.css` | `open()`, `close()`; emite `user-created` | newuser |
| `sd-user-directory` | `user-directory.js` / `user-directory.css` | — | userlist |
| `sd-role-assignment` | `role-assignment.js` / `role-assignment.css` | — | roleselector |
| `sd-technician-directory` | `technician-directory.js` / `technician-directory.css` | — | techguys |
| `sd-ticket-assign` | `ticket-assign.js` / `ticket-assign.css` | — | assignation |
| `sd-ticket-list` | `ticket-list.js` / `ticket-list.css` | atributo `scope` | ticketlist, technician |
| `sd-technician-dashboard` | `technician-dashboard.js` / `role-dashboard.css` | — | technician |
| `sd-assigned-tickets` | `assigned-tickets.js` / `assigned-tickets.css` | `setFilter(status)` | technician |
| `sd-user-dashboard` | `user-dashboard.js` / `role-dashboard.css` | — | user |
| `sd-user-portal` | `user-portal.js` / `user-portal.css` | atributo observado `mode` | create-ticket, my-tickets |
| `RevenueChart` | `revenue-chart.js` / `revenue-chart.css` (light DOM) | `new RevenueChart(host).mount()` | superadmin |

Plantilla común: campos privados `#root`, `#ready`, `#requestId`, `#timers`; `connectedCallback`
crea la sombra una vez y espera `attachStyles(this.#root, "<css>")`; `disconnectedCallback`
limpia temporizadores; `#renderState(state, message)` pinta los cuatro estados.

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

El argumento es el nombre del archivo en `stylesheet/components/` con exact-case (`"user-list.css"`).

### Catálogo de modales

| # | Dueño | Selector | Endpoint | Cierre por backdrop | Escape |
|---|---|---|---|---|---|
| 1 | `main.js` | `#register-dialog` | `POST /api/auth/register` | sí | bloqueado durante envío |
| 2 | `sd-change-password-modal` | `#change-pwd-dialog` | `POST /api/auth/change-password` | solo si `voluntary` | bloqueado si `voluntary: false` o envío |
| 3 | `sd-user-form-modal` | `dialog.modal` | `POST /api/user/add` | sí | bloqueado durante envío |
| 4 | `sd-user-directory` | `#confirm-dialog` | `DELETE /api/user/delete/{name}` | sí | bloqueado durante envío |
| 5 | `sd-user-directory` | `#edit-dialog` | `PUT /api/user/update`, `GET /api/user/{username}/permissions` | sí | bloqueado durante envío |
| 6 | `sd-user-directory` | `#reset-dialog` | `POST /api/user/{username}/reset-password` | sí | bloqueado durante envío |
| 7 | `sd-role-assignment` | `dialog.confirm` | — | sí | limpia `#pendingUsername` |
| 8 | `sd-technician-directory` | `#confirm-dialog` | `DELETE /api/user/delete/{name}` | sí | bloqueado durante envío |
| 9 | `sd-technician-directory` | `#tech-edit-dialog` | `PATCH /api/technicians/{username}` | sí | bloqueado durante envío |
| 10 | `sd-assigned-tickets` | `#ticket-modal` | transitions, comments, history | sí | bloqueado durante envío |
| 11 | `sd-user-portal` | `#mt-modal` | `PUT /api/tickets/{id}`, transitions, comments, history | sí | bloqueado durante envío |

Helper interno de cada componente:

```js
#openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  (dialog.querySelector("[autofocus]") ?? dialog.querySelector("input, select, textarea, button"))?.focus();
}
// dialog.addEventListener("click", (e) => { if (e.target === dialog && !this.#busy) dialog.close(); });
// dialog.addEventListener("cancel", (e) => { if (this.#busy) e.preventDefault(); });
```

### Estados visuales

| Estado | Marcado | Texto (es) |
|---|---|---|
| loading | `<div class="state" aria-busy="true">` | "Cargando..." |
| empty | `<div class="state" role="status">` | mensaje del recurso |
| error | `<div class="notice notice--error" role="alert">` + `button[data-action="retry"]` | `escapeHtml(err.message)` + "Reintentar" |
| data | contenido del componente | — |

### Flujos clave

```mermaid
sequenceDiagram
  participant L as main.js
  participant A as Backend API
  participant M as sd-change-password-modal
  L->>A: POST /api/auth/login { username|email, identifier, password }
  A-->>L: { token, username, mustChangePassword }
  L->>A: GET /api/auth/me (Bearer token)
  A-->>L: UserPermissionsDto
  L->>L: sessionStorage authToken, userRole, username, currentUser
  alt mustChangePassword
    L->>M: promptChangePassword({ token, username, currentPassword, voluntary: false })
    M->>A: POST /api/auth/change-password
    M-->>L: true (o false → sessionStorage.clear())
  end
  L->>L: location = getRedirectUrlForRole(role)
```

- `newuser.html`: `sd-user-list` emite `user-add-requested` → `pages/new-user.js` llama `form.open()`;
  `sd-user-form-modal` emite `user-created` → `list.reload()` y `list.notify(...)`.
- `sd-role-assignment`: `diffAccess(original, edited)` → `applyAccessChanges(username, diff)` ejecuta
  `assignRole` si cambió el rol, después `assignPermission` y `removePermission` en serie.
- `sd-ticket-assign`: `OPEN` → `assignTicket`; `ASSIGNED` → `reassignTicket` con justificación;
  `400` en `assign` → `getTicketById` y, si ya está `ASSIGNED`, un reintento con `reassignTicket`.
- `technician.html`: `technician-nav.js` escucha `hashchange`, muestra la sección y llama
  `setFilter("RESOLVED" | "ALL")` en `sd-assigned-tickets`.
- Gráficas: 12 cubos `Ene`–`Dic` del año actual a partir de `createdAt` de `GET /api/tickets`;
  la ruta SVG se calcula en cliente y cada punto es enfocable (`tabindex="0"`) con tooltip.

## Data Models

```text
Session (sessionStorage)  authToken: string · userRole: string · username: string
                          currentUser: JSON UserPermissionsDto
ApiError                  { status: number, message: string, fieldErrors: Record<string,string>, payload }
UserView                  { username, email, role, roleLabel, permissions[], locked, disabled, mustChangePassword }
AccessDiff                { roleChanged: boolean, role: string, addPermissions: string[], removePermissions: string[] }
TicketResponse            { id, title, description, category, priority, status, applicantUsername,
                            technicianUsername, createdAt, updatedAt }
CommentResponse           { id, ticketId, content, authorUsername, visibility, createdAt }
StatusHistoryResponse     { id, ticketId, previousStatus, newStatus, changedBy, action, changedAt }
TechnicianResponse        { username, specialty, availabilityStatus, activeTicketsCount, lastAssignedAt }
TechnicianAvailability    { username, specialty, activeTicketsCount }   (GET /api/technicians/available)
UserDto                   { username, email, password (solo escritura), locked, disabled, mustChangePassword,
                            role, roles[], additionalPermissions[] }
UserPermissionsDto        { username, role, rolePermissions[], additionalPermissions[], effectivePermissions[] }
LoginResponseDto          { token, username, mustChangePassword }
StateTransitionRequest    { action, technicianUsername?, status? }  action ∈ ASSIGN|REASSIGN|START_PROGRESS|RESOLVE|CONFIRM_CLOSE
StateTransitionResponse   { ticketId, action, previousStatus, newStatus, technicianUsername, changedBy, changedAt }
TicketAssignmentResponse  { id, ticketId, previousTechnician, newTechnician, assignedBy, assignmentType,
                            justification, assignedAt, status }
RoleCatalogDto            { name, permissions[] } · PermissionCatalogDto { name }
TechnicianView            { username, email, ...TechnicianResponse }   (merge /api/user/all + /api/technicians)
DashboardMetricsResponse  { totalTickets, openTickets, assignedTickets, inProgressTickets, resolvedTickets, closedTickets }
MonthlySeries             Array<{ label: "Ene 2026", count: number }> de longitud 12
```

Mapas ES/EN (`messages.tickets.es.js`): `REDES|NETWORK → "Redes"`, `ACCESOS|ACCESS → "Accesos"`,
`OTROS|OTHER → "Otros"`, `HARDWARE → "Hardware"`, `SOFTWARE → "Software"` (sin alias), `BAJA|LOW → "Baja"`, `MEDIA|MEDIUM → "Media"`, `ALTA|HIGH → "Alta"`,
`CRITICA|CRITICAL → "Crítica"`; `PRIORITY_ORDER`: crítica 0, alta 1, media 2, baja 3.

## Error Handling

| Caso | Http_Client | UI |
|---|---|---|
| Red caída | `ApiError(0, "No se pudo conectar con el servidor de Service Desk.")` | aviso inline + Reintentar |
| 400 | `fieldErrors = payload.errors`, `message = Object.values(errors).join(" · ")` o `payload.message` | errores bajo `[data-error-for]` y aviso general |
| 401 | `sessionStorage.clear()` y `location.replace("./index.html")` salvo en `/` o `/index.html` | en login: mensaje inline |
| 403 | mensaje de `MESSAGES.errors.byStatus[403]` si no hay `message` | aviso inline; `permission.service` usa fallback |
| 404 / 409 | `payload.message` | aviso dentro del modal sin cerrarlo |
| 500 | `MESSAGES.errors.byStatus[500]` | aviso inline + Reintentar |

## Correctness Properties

Solo las funciones puras de la capa base admiten pruebas basadas en propiedades. El resto de criterios
(UI, configuración, inventario, HTTP) se valida con las técnicas de la estrategia de pruebas.

### Property 1: escapeHtml neutraliza HTML y es reversible

Para toda cadena `s`, `escapeHtml(s)` no contiene `<`, `>`, `"` ni `'`, todo `&` inicia una entidad
(`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`), y decodificar esas cinco entidades devuelve `s`.

**Validates: Requirements 5.3**

### Property 2: clasificación de rol total y estable

Para todo valor `role` (cadena arbitraria, `null` o `undefined`), `homeForRole(role)` pertenece a
`{"superadmin.html", "technician.html", "user.html"}`, no depende de mayúsculas ni espacios exteriores,
y devuelve `user.html` para todo rol que no sea `ADMIN`, `SUPERADMIN`, `TECHNICIAN`, `TECH` o `TECNICO`.

**Validates: Requirements 7.1**

### Property 3: diffAccess aplica exactamente las diferencias

Para todo par de estados `original` y `edited` `{ role, permissions[] }`, aplicar
`diffAccess(original, edited)` sobre `original` produce el rol y el conjunto de permisos de `edited`;
`addPermissions` y `removePermissions` son disjuntos; y `diffAccess(x, x)` no contiene cambios.

**Validates: Requirements 14.2**

### Property 4: etiquetas ES/EN equivalentes

Para todo par canónico/alias (`REDES`/`NETWORK`, `ACCESOS`/`ACCESS`, `OTROS`/`OTHER`, `BAJA`/`LOW`,
`MEDIA`/`MEDIUM`, `ALTA`/`HIGH`, `CRITICA`/`CRITICAL`) en cualquier combinación de mayúsculas,
la etiqueta, el estilo y el orden de prioridad coinciden, y `toApiCategory`/`toApiPriority` devuelven
el alias en inglés.

**Validates: Requirements 8.9, 18.6**

### Property 5: mensaje de errores de validación

Para todo mapa no vacío `errors` de cadenas, `extractMessage({ errors }, 400)` es igual a
`Object.values(errors).join(" · ")`.

**Validates: Requirements 6.5**

## Testing Strategy

Las propiedades 1–5 se prueban con `node:test` (incluido en Node, sin npm) en `tests/frontend/*.test.mjs`
en la raíz del repositorio, fuera de `frontend/`, para no romper la regla zero-build. Un generador
aleatorio con semilla fija (`tests/frontend/gen.mjs`) produce al menos 100 casos por propiedad y
reporta la semilla y el contraejemplo al fallar. Se ejecutan con `node --test "tests/frontend/**/*.test.mjs"`.
Por eso `modules/sidebar-toggle.js` solo toca `document` dentro de `init()`, invocado cuando
`typeof document !== "undefined"`, y puede importarse en Node.

Cada requisito no cubierto por propiedades se verifica con la técnica más adecuada:

| Técnica | Cubre | Herramienta |
|---|---|---|
| Sintaxis | Req. 3, 23.1 | `node --check` sobre cada `frontend/Scripts/**/*.js` |
| Inventario | Req. 3.3, 3.4, 4.1, 4.7 | `find frontend -type f` contado por carpeta (12 / 18 / 23 / 42) |
| Exact-case | Req. 3.5, 23.2 | script Node de un solo uso (fuera del repo) que resuelve `src`, `href`, `import`, `@import` y `attachStyles()` y compara con `readdirSync` |
| Reglas estáticas | Req. 5, 20, 21, 23.3 | `grep` de `alert(`, `confirm(`, `prompt(`, `showModal()` sin `!x.open`, `innerHTML` con `${` sin `escapeHtml` |
| Cobertura API | Req. 9, 23.4 | `grep '/api/'` en `frontend/Scripts` contra la matriz de 34 endpoints y `/v3/api-docs` vía MCP `fetch` si el backend está arriba |
| Contrato | Req. 2 | MCP `fetch http://localhost:8051/v3/api-docs` o lectura de controladores |
| Integración UI↔API | Req. 6–19 | con backend (`dev`) y `npx serve frontend -l 5500`: login de `superadmin`, registro, primer ingreso, CRUD de usuarios, catálogo, asignación, ciclo `OPEN → CLOSED`, comentarios y gráficas |
| Marca | Req. 4.8, 23.5 | `grep -ri` de nombres ajenos a Service Desk |
| Backend | regresión | `./gradlew clean test` (0 warnings) antes de marcar tareas backend en `[x]` |
| Git | Req. 23.8–23.10 | `git status`, `git diff --staged`, `git log --oneline` |

Si el backend o un binario MCP no están disponibles, la prueba correspondiente se reporta como
"no ejecutada" con el motivo; nunca se simula su salida.

## Contract Verification

- **Fecha:** 2026-12-19 (tarea 1.9).
- **Contrato vivo `/v3/api-docs`: no ejecutado.** `curl -s -m 5 http://localhost:8051/v3/api-docs`
  devolvió código `000` (exit 7, conexión rechazada: backend detenido). El MCP `fetch` rechazó la URL
  porque `localhost` resuelve a `::1` y el servidor no se lanzó con `--allow-private-ips`.
  `.kiro/settings/mcp.json` declara `postgres`, `fetch` y `context7`; no se modificó.
- **Fuente usada:** anotaciones `@*Mapping` de los 10 controladores y los `record` DTO de
  `backend/src/main/java/com/servicedesk/api` (`domain/dto`, `modules/*/dto`, `modules/*/enums`).
- **Endpoints:** 34 lógicos confirmados con sus métodos: auth 4, catálogo 6, `/api/user` 10,
  tickets 4, assign 1, reassign 1, transitions 1, comments 2, history 1, dashboard 1, técnicos 3.
  Alias no consumidos: `PATCH .../assign`, `PATCH .../status`, `/api/users/technicians`, `/api/reports/summary`.
- **Campos JSON confirmados:** `LoginDto { identifier, username, email, password }`,
  `RegisterDto { username, email, password }` → `201 { message, username, email, role }`,
  `ChangePasswordDto { currentPassword, newPassword }` → `{ message, mustChangePassword }`,
  `ResetPassword { temporaryPassword? }` → `{ message, temporaryPassword, mustChangePassword }`,
  `DELETE /api/user/delete/{name}` → `{ message, username }`, `UserRoleDto { username, role }`,
  `UserPermissionDto { username, permission }`, `TicketCreateRequest`/`TicketUpdateRequest
  { title, description, category, priority }`, `TicketAssignRequest { technicianUsername }`,
  `TicketReassignRequest { technicianUsername, justification }`, `CommentCreateRequest { content, visibility }`,
  `TechnicianProfileUpdateRequest { availabilityStatus, specialty }` y las respuestas de Data Models.
- **Enums:** `TicketStatus` OPEN·ASSIGNED·IN_PROGRESS·RESOLVED·CLOSED; `CommentVisibility` PUBLIC·INTERNAL;
  `TechnicianAvailabilityStatus` AVAILABLE·BUSY·ON_LEAVE·OFFLINE; `AssignmentType` INITIAL·REASSIGNMENT.
- **Discrepancias corregidas en este documento:**
  1. `GET /api/technicians/available` devuelve `TechnicianAvailabilityResponse { username, specialty,
     activeTicketsCount }`, no `TechnicianResponse` (sin `availabilityStatus` ni `lastAssignedAt`).
  2. `TicketCategory` incluye además `HARDWARE` y `SOFTWARE`, sin alias inglés; se añadieron a los mapas.
  3. `GET /api/tickets` acepta filtros opcionales `status`, `priority`, `category`.
  4. Faltaban en Data Models `UserDto` (`roles[]`, `additionalPermissions[]`; `password` solo escritura),
     `UserPermissionsDto`, `LoginResponseDto`, `StateTransitionRequest/Response`,
     `TicketAssignmentResponse`, `RoleCatalogDto` y `PermissionCatalogDto`.
  5. Fallback de permisos: `GET /api/permissions` devuelve `[{ name }]` y `GET /api/user/permissions`
     devuelve `string[]`; `permission.service.js` debe normalizar ambos a objetos `{ name }`
     (Requirement 9.6).
- **Pendiente:** repetir la verificación contra `/v3/api-docs` con el backend en perfil `dev` (Hito 7).

## Integration Test Results (Hito 5)

**Fecha:** 2026-12-19 · Tarea 5.5 · scripts one-off fuera del repositorio (`%TEMP%\sd-e2e`).

- **Servidor estático:** `npx serve frontend -l 5500`. Crawler Node sobre las 12 páginas siguiendo
  `src`/`href`, `@import`/`url()`, `import` estáticos y dinámicos, `new URL(..., import.meta.url)` y
  `attachStyles()`: **94 URLs, 94 × 200, 0 × 404**, sin discrepancias de mayúsculas en disco
  (12 HTML, 23 CSS, 42 JS, 16 SVG). Los 18 assets pedidos directamente: 18 × 200.
  `Assets/Icons/user-logo.svg` y `Assets/Static/logo-brand.png` existen pero ninguna página los referencia.
- **Backend:** PostgreSQL respondía en 5432, pero la clave del superadmin de `dev` sale de
  `${ADMIN_PASSWORD:...}` y no era legible. Por decisión del usuario se usó **H2 efímero**:
  `bootJar` + H2 de la caché de Gradle (`PropertiesLauncher`, `loader.path`), puerto 8051, perfil
  `e2e`, y admin y secreto JWT temporales pasados por argumentos. La BD `dev` no se tocó.
- **API E2E con los servicios reales del frontend** (`config/http-client.js`, `services/*.js`,
  `modules/login-form.js`; `sessionStorage`/`location` simulados): **37/37 PASS**.
  - Auth: login por username y por email (devuelve el username canónico), `/api/auth/me`, registro
    `USER` (`mustChangePassword=false`), clave débil → 400, clave errónea → 401.
  - Primer ingreso: técnico creado con `createUser` (`mustChangePassword=true`), `change-password`,
    nuevo login sin la marca.
  - Catálogo: `createPermission`, `createRole`, añadir y quitar permisos de un rol, `listPermissions`
    (21), `listAssignableRoles`; `assignPermission`/`removePermission` por usuario.
  - Técnicos: `listTechnicians`, `listAvailableTechnicians`, `updateTechnicianProfile`.
  - Tickets: alta con valores ES (`REDES/ALTA`) y EN normalizados (`ACCESS/CRITICAL` → `ACCESOS/CRITICA`),
    edición en `OPEN`, `assign`, `reassign` (sin justificación → 400), `START_PROGRESS`, `RESOLVE`,
    `CONFIRM_CLOSE`. Historial `OPEN→ASSIGNED→ASSIGNED→IN_PROGRESS→RESOLVED→CLOSED`.
  - Comentarios: el `USER` no ve los `INTERNAL` y el admin sí; comentar en `CLOSED` → 400.
  - `getDashboardStats` y `groupByMonth` (12 meses, suma 2). `USER` en un endpoint de admin → 403.
  - `resetUserPassword` (`mustChangePassword=true`), `updateUser`, `deleteUser` de un USER sin
    historial → 200; `deleteTechnician` de un técnico con historial → 409.
  - 401 con token inválido: `handleUnauthorized` vacía la sesión y hace `replace("./index.html")`;
    en `/index.html` no redirige.
  - CORS: con `Origin: http://localhost:5500`, el preflight y el GET devuelven 200 con
    `Access-Control-Allow-Origin: http://localhost:5500`.
- **Contrato `/v3/api-docs`:** 33 paths y 40 operaciones = 34 lógicas + 6 alias no consumidos
  (`PATCH .../assign`, `PATCH .../status`, 3 × `/api/users/technicians*`, `GET /api/reports/summary`).
  Las 34 aparecen en `frontend/Scripts/`. `assignRole` y `GET /api/user/permissions` (fallback) no se
  ejercitaron en el script.
- **No ejecutada (sin navegador):** flujos de UI con clics (formularios, modales, guards por rol en
  página, logout, navegación por hash). No había navegador headless y no se instaló ninguno.
- **Defectos:** no se encontraron en el frontend ni en el backend. No se cambió código.
