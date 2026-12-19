# Design Document — User RBAC and Catalog

## Overview

La capa de identidad de **Service Desk** vive en `com.servicedesk.api.domain`
(DTOs, puertos, servicios), `com.servicedesk.api.persistance` (entidades, Spring Data, MapStruct,
adaptadores) y `com.servicedesk.api.web` (configuración de seguridad y controladores
`AuthController`, `UserController`, `SecurityCatalogController`).

## Security data model

```mermaid
erDiagram
  USER ||--|| USER_ROLE : "username (uk_user_role_username)"
  APP_ROLE ||--o{ USER_ROLE : "role"
  APP_ROLE ||--o{ ROLE_PERMISSION : "role"
  APP_PERMISSION ||--o{ ROLE_PERMISSION : "permission"
  USER ||--o{ USER_PERMISSION : "username"
  APP_PERMISSION ||--o{ USER_PERMISSION : "permission"
  USER ||--o| TECHNICIAN_PROFILES : "MapsId username"
  USER {
    varchar username PK "50"
    varchar email UK "200"
    varchar password
    boolean locked
    boolean disabled
    boolean must_change_password "default true"
  }
  USER_ROLE {
    varchar username PK,FK
    varchar role FK
    timestamp granted_date
  }
  APP_ROLE { varchar name PK "50" }
  APP_PERMISSION { varchar name PK "50" }
  ROLE_PERMISSION { varchar role PK,FK
    varchar permission PK,FK }
  USER_PERMISSION { varchar username PK,FK
    varchar permission PK,FK }
  TECHNICIAN_PROFILES {
    varchar username PK,FK
    varchar availability_status
    int active_tickets_count
    varchar specialty
    timestamp last_assigned_at
  }
```

La tabla `"user"` se cita automáticamente con `hibernate.auto_quote_keyword=true`.

## Authentication flow

```mermaid
sequenceDiagram
  participant B as Browser (http-client.js)
  participant F as JwtFilter
  participant U as UserSecurityService
  participant R as UserRepository
  participant C as Controller (@PreAuthorize)
  B->>F: Authorization: Bearer <jwt>
  F->>F: JwtUtil.verify (HMAC256, issuer, exp)
  alt token inválido o expirado
    F-->>B: 401 JSON (authenticationEntryPoint)
  else token válido
    F->>U: loadUserByUsername(subject)
    U->>R: findByUsername / findByEmail(lower)
    R-->>U: UserEntity + rol + permisos
    U-->>F: UserDetails (ROLE_X + permisos efectivos)
    F->>F: isEnabled, isAccountNonLocked, ...
    F->>C: SecurityContext autenticado
    C-->>B: 200/201 o 403 JSON (accessDeniedHandler)
  end
```

- `JwtProperties` (`@ConfigurationProperties("security.jwt")`, `@Validated`): `secret`, `issuer`,
  `expiration` (`Duration`, `>= 1s`). Registrado con `@EnableConfigurationProperties` en `JwtUtil`.
- `SecurityConfig`: stateless, CSRF off, CORS vía `CorsConfig`, `JwtFilter` antes de
  `UsernamePasswordAuthenticationFilter`, `DaoAuthenticationProvider` con `BCryptPasswordEncoder`.
- `SecurityBootstrapConfig` (`ApplicationRunner`) → `SecurityBootstrapService.initialize()`;
  `UserRoleSchemaMigration` (`@Order(HIGHEST_PRECEDENCE)`) corre antes y solo en PostgreSQL ejecuta
  `db/postgresql/single-role-and-user-permissions.sql`.

## Endpoints

| Método | Ruta | Autorización | Request | Response |
|---|---|---|---|---|
| POST | `/api/auth/register` | permitAll | `RegisterDto` | `201 { message, username, email, role }` |
| POST | `/api/auth/login` | permitAll | `LoginDto` | `200 LoginResponseDto` / `400` / `401` |
| POST | `/api/auth/change-password` | `isAuthenticated()` | `ChangePasswordDto` | `200 { message }` |
| GET | `/api/auth/me` | `isAuthenticated()` | — | `UserPermissionsDto` |
| GET | `/api/user/all` | `USER_READ` | — | `UserDto[]` |
| POST | `/api/user/add` | `USER_CREATE` (+`ROLE_ASSIGN`/`PERMISSION_ASSIGN`) | `UserDto` | `201 UserDto` |
| PUT | `/api/user/update` | `USER_UPDATE` (+`ROLE_ASSIGN`/`PERMISSION_ASSIGN`) | `UserDto` parcial | `200 UserDto` |
| POST | `/api/user/assignRole` | `ROLE_ASSIGN` | `UserRoleDto` | `200 UserDto` |
| POST | `/api/user/assignPermission` | `PERMISSION_ASSIGN` | `UserPermissionDto` | `200 UserPermissionsDto` |
| DELETE | `/api/user/{username}/permissions/{permission}` | `PERMISSION_ASSIGN` | — | `200 UserPermissionsDto` |
| GET | `/api/user/{username}/permissions` | `USER_READ` | — | `UserPermissionsDto` |
| GET | `/api/user/permissions` | `PERMISSION_ASSIGN` | — | `string[]` |
| DELETE | `/api/user/delete/{name}` | `USER_DELETE` | — | `200 { message }` / `404` / `409` |
| POST | `/api/user/{username}/reset-password` | `USER_UPDATE` o `ADMIN` | `ResetPassword?` | `200 { message, temporaryPassword, mustChangePassword }` |
| GET | `/api/roles` | `ROLE_MANAGE` | — | `RoleCatalogDto[]` |
| POST | `/api/roles` | `ROLE_MANAGE` (+`PERMISSION_MANAGE`) | `RoleCatalogDto` | `201 RoleCatalogDto` |
| GET | `/api/permissions` | `PERMISSION_MANAGE` | — | `PermissionCatalogDto[]` |
| POST | `/api/permissions` | `PERMISSION_MANAGE` | `PermissionCatalogDto` | `201 PermissionCatalogDto` |
| PUT | `/api/roles/{role}/permissions/{permission}` | `ROLE_MANAGE` y `PERMISSION_MANAGE` | — | `200 RoleCatalogDto` |
| DELETE | `/api/roles/{role}/permissions/{permission}` | `ROLE_MANAGE` y `PERMISSION_MANAGE` | — | `200 RoleCatalogDto` / `409` |

Junto con los endpoints de la spec `ticket-lifecycle-and-assignment` se completan **34 endpoints
lógicos** en 10 controladores.

## Data contracts

```text
RegisterDto          { username @NotBlank @Size(3,50), email @NotBlank, password @NotBlank }
LoginDto             { identifier, username, email, password }  getIdentifier()
ChangePasswordDto    { currentPassword @NotBlank, newPassword @NotBlank }
UserDto              { username, email, password (WRITE_ONLY), locked, disabled, mustChangePassword,
                       role, roles, additionalPermissions }
UserRoleDto          { username, role }
UserPermissionDto    { username, permission }
UserPermissionsDto   { username, role, rolePermissions, additionalPermissions, effectivePermissions }
RoleCatalogDto       { name, permissions }
PermissionCatalogDto { name }
ResetPassword        { temporaryPassword? }
LoginResponseDto     { token, username, mustChangePassword }
```

## Frontend design

- `config/http-client.js`: `apiRequest(path, { method = "GET", body, token, query } = {})` adjunta
  `Authorization: Bearer` (token explícito o `authToken` de `sessionStorage`), parsea JSON o texto y,
  si la respuesta no es `2xx`, lanza `ApiError { status, message, fieldErrors, payload }`. El
  mensaje sale de `extractMessage(payload, status)`: `Object.values(payload.errors).join(" · ")`,
  `payload.message`, `payload.error` o el texto de `MESSAGES.errors.byStatus`. Red caída →
  `ApiError(0, "No se pudo conectar con el servidor de Service Desk.")`. En `401` ejecuta
  `sessionStorage.clear()` y redirige a `./index.html` salvo en `/` o `/index.html`.
- `modules/sidebar-toggle.js`: guard por página (`ADMIN` en vistas admin, `TECHNICIAN` en
  `technician.html`, resto en vistas de usuario; `/` e `index.html` públicos), toggle responsive del
  sidebar, logout que limpia `sessionStorage`, y botón `#header-change-pwd-btn` en `.app-header__user`
  que abre `promptChangePassword({ token, username, voluntary: true })`.
- `<sd-change-password-modal>`: `promptChangePassword()` devuelve una `Promise<boolean>`;
  en modo obligatorio bloquea `Escape` (`cancel` → `preventDefault`) y el botón *Cancelar* cierra sesión.
- Modales CRUD (`sd-user-form-modal`, `sd-user-directory`, `sd-role-assignment`,
  `sd-technician-directory`): `<dialog>` dentro del Shadow DOM, `if (!dialog.open) dialog.showModal()`,
  errores inline por campo y mensajes de éxito no bloqueantes.
- `services/role.service.js` expone `isProtectedRole("ADMIN")` y `listAssignableRoles()`;
  `permission.service.js` hace fallback `GET /api/permissions` → `GET /api/user/permissions` en `403`.

### Sesión (`sessionStorage`)

| Clave | Valor | Escrita por | Leída por |
|---|---|---|---|
| `authToken` | JWT de `/api/auth/login` | `main.js` | `http-client.js`, `sidebar-toggle.js` |
| `userRole` | `role` de `/api/auth/me` | `main.js` | `enforceSessionGuard()`, componentes |
| `username` | `username` canónico del login | `main.js` | cabecera, `<sd-change-password-modal>` |
| `currentUser` | JSON de `UserPermissionsDto` | `main.js` | componentes que muestran permisos |

Se limpia con `sessionStorage.clear()` en logout, en `401` (`http-client.js`) y al cancelar el
cambio de clave obligatorio. Las claves se exponen como `SESSION_KEYS` en `config/api.config.js`.

### Redirección por rol (`homeForRole`)

`modules/sidebar-toggle.js` exporta la única función `homeForRole(role)`: `ADMIN`/`SUPERADMIN` →
`superadmin.html`; `TECHNICIAN`/`TECH`/`TECNICO` → `technician.html`; cualquier otro rol (incluidos
los personalizados) → `user.html`. `main.js` la importa en `getRedirectUrlForRole(role)` y
`enforceSessionGuard()` la compara con `<body data-portal="admin|technician|user">`.

### Flujo `CustomEvent` en `newuser.html`

```mermaid
sequenceDiagram
  participant L as sd-user-list
  participant P as pages/new-user.js
  participant F as sd-user-form-modal
  participant A as Backend API
  L->>P: CustomEvent "user-add-requested" { bubbles: true, composed: true }
  P->>F: form.open()
  F->>A: POST /api/user/add { ..., mustChangePassword: true }
  A-->>F: 201 UserDto
  F->>P: CustomEvent "user-created" { detail: UserDto, bubbles: true, composed: true }
  P->>L: list.reload() + list.notify("Usuario creado")
```

`composed: true` permite que el evento cruce el límite del Shadow DOM hasta `document`.

### Diferencias de acceso (`utils/access-diff.js` + `access.service.js`)

```text
diffAccess(original, edited) → { roleChanged, role, addPermissions[], removePermissions[] }
  original, edited = { role, permissions[] }   (permisos adicionales, sin los heredados del rol)
  roleChanged       = normalizado(original.role) !== normalizado(edited.role)
  addPermissions    = edited.permissions − original.permissions
  removePermissions = original.permissions − edited.permissions   (disjunto de addPermissions)
```

`applyAccessChanges(username, diff)` ejecuta en serie, deteniéndose en el primer error:
1. `assignRole` (`POST /api/user/assignRole`) solo si `roleChanged`.
2. `assignPermission` (`POST /api/user/assignPermission`) por cada elemento de `addPermissions`.
3. `removePermission` (`DELETE /api/user/{username}/permissions/{permission}`) por cada elemento de `removePermissions`.

El orden evita que un cambio de rol posterior deje permisos adicionales inconsistentes.

### Fallback de permisos (`permission.service.js`)

`listPermissions()` llama a `GET /api/permissions` (`PERMISSION_MANAGE`). Si responde `403`,
reintenta con `GET /api/user/permissions` (`PERMISSION_ASSIGN`), que devuelve `string[]`, y
normaliza cada nombre a `{ name }` para que ambas fuentes tengan la forma `PermissionCatalogDto[]`.
Cualquier otro error se propaga como `ApiError`.

### Modales RBAC

Todos usan `if (!dialog.open) dialog.showModal()`, errores inline con `role="alert"` y cierre por
fondo con `if (e.target === dialog) dialog.close()` salvo que se indique lo contrario.

| # | Dueño | Selector | Endpoint | Fondo | Escape |
|---|---|---|---|---|---|
| 1 | `main.js` (`index.html`) | `#register-dialog` | `POST /api/auth/register` | cierra | bloqueado durante envío |
| 2 | `<sd-change-password-modal>` | `#change-pwd-dialog` | `POST /api/auth/change-password` | solo si `voluntary` | bloqueado si `voluntary: false` o durante envío |
| 3 | `<sd-user-form-modal>` | `dialog.modal` | `POST /api/user/add` | cierra | bloqueado durante envío |
| 4 | `<sd-user-directory>` | `#confirm-dialog` | `DELETE /api/user/delete/{name}` | cierra | bloqueado durante envío |
| 5 | `<sd-user-directory>` | `#edit-dialog` | `GET /api/user/{username}/permissions`, `PUT /api/user/update` | cierra | bloqueado durante envío |
| 6 | `<sd-user-directory>` | `#reset-dialog` | `POST /api/user/{username}/reset-password` | cierra | bloqueado durante envío |
| 7 | `<sd-role-assignment>` | `dialog.confirm` | — (Descartar / Seguir editando) | cierra | cierra y limpia `#pendingUsername` |
| 8 | `<sd-technician-directory>` | `#confirm-dialog` | `DELETE /api/user/delete/{name}` (`409` inline) | cierra | bloqueado durante envío |
| 9 | `<sd-technician-directory>` | `#tech-edit-dialog` | `PATCH /api/technicians/{username}` | cierra | bloqueado durante envío |

## Error Handling

Mismo formato JSON que la spec de tickets (`ApiExceptionHandler`), con `errors` por campo en
`MethodArgumentNotValidException` y en validaciones manuales de patrones (`ValidationException` →
`400` con `errors`).

## Testing Strategy

`ServiceDeskApplicationTests`: CP-01–CP-04 (Swagger, bootstrap, registro, duplicado, login, 401),
CP-18–CP-20 (catálogo, update/reset/change-password, borrado de técnico) y CP-22 (login con
mayúsculas, 401 JSON, rol personalizado). `JwtUtilTests` valida firma/emisor/expiración y rechazos.
