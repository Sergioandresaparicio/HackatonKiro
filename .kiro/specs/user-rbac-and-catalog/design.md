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

- `config/http-client.js`: `request(path, { method, body, auth })` adjunta `Bearer`, parsea JSON o
  texto, construye `ApiError(status, message, fieldErrors)` desde `payload.errors`,
  `payload.message` o `payload.error`. En `401` limpia `sessionStorage` y redirige a `./index.html`
  salvo en `/` o `/index.html`.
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

## Error Handling

Mismo formato JSON que la spec de tickets (`ApiExceptionHandler`), con `errors` por campo en
`MethodArgumentNotValidException` y en validaciones manuales de patrones (`ValidationException` →
`400` con `errors`).

## Testing Strategy

`ServiceDeskApplicationTests`: CP-01–CP-04 (Swagger, bootstrap, registro, duplicado, login, 401),
CP-18–CP-20 (catálogo, update/reset/change-password, borrado de técnico) y CP-22 (login con
mayúsculas, 401 JSON, rol personalizado). `JwtUtilTests` valida firma/emisor/expiración y rechazos.
