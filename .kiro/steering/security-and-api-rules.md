---
inclusion: always
---

# Service Desk — Reglas de seguridad y API

## Autenticación

- `AuthController.login` **no** valida la complejidad de la contraseña antes de autenticar.
  Solo rechaza con `400` usuario/contraseña vacíos y delega en el `AuthenticationManager`
  (`401` ante `AuthenticationException`).
- `LoginDto.getIdentifier()` prioriza `identifier` → `username` (preservando mayúsculas) →
  `email` (en minúsculas). La respuesta devuelve siempre el `username` canónico.
- `UserSecurityService` carga el usuario vía `UserRepository.loadUserByUsername(identifier)`:
  primero por `username` exacto y luego `findByEmail(identifier.trim().toLowerCase())`.
- `JwtFilter` valida firma HMAC256, emisor y expiración, recarga el usuario desde BD y exige
  `isEnabled()`, `isAccountNonLocked()`, `isAccountNonExpired()` e `isCredentialsNonExpired()`.

## Patrones de validación (idénticos en backend y frontend)

```text
EMAIL_PATTERN    = ^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$
PASSWORD_PATTERN = ^(?=.*[A-Z])(?=.*[^a-zA-Z0-9\s]).{6,}$
```

- Contraseña: mínimo 6 caracteres, al menos 1 mayúscula y 1 carácter especial. **No** se exige dígito.
- `UserRepository` aplica ambos patrones en `register`, `save`, `update`, `changeUserPassword` y
  `adminResetPassword`.
- El frontend usa la misma regla en el registro de `index.html`, el alta de usuarios y
  `sd-change-password-modal`; los patrones provienen de una única fuente:
  `Scripts/validators/new-user.validator.js`.
- Nombres de roles y permisos del catálogo: `[A-Za-z][A-Za-z0-9_]{0,49}`.

## Autorización

- `SecurityConfig`: `permitAll()` **solo** en `/api/auth/login`, `/api/auth/register`,
  `/swagger-ui.html`, `/swagger-ui/**`, `/v3/api-docs`, `/v3/api-docs/**`, `/v3/api-docs.yaml`.
  Además se permiten los despachos internos `DispatcherType.ERROR`/`FORWARD` (no son rutas de
  negocio) para que un 404/405 con JWT válido no se convierta en 401 al reenviarse a `/error`.
  Todo lo demás `authenticated()` y cada endpoint con `@PreAuthorize`.
- Sesión stateless, CSRF deshabilitado, CORS activo.
- `authenticationEntryPoint` → JSON `401` (sin token, JWT inválido o expirado).
  `accessDeniedHandler` → JSON `403`.
- Autoridades del principal: `ROLE_<rol>` + permisos efectivos (permisos del rol ∪ permisos adicionales).
- `CorsConfig` lee `${app.cors.allowed-origins:...}` (lista separada por comas).

## Transacciones

- `@Transactional` en creación/eliminación de `TechnicianProfile`, actualización de
  `activeTicketsCount`, asignación/reasignación y transiciones.
- `TicketAssignmentLog` y `StatusHistory` se registran con `@Transactional(propagation = MANDATORY)`:
  nunca fuera de la transacción del caso de uso.
- Asignaciones y transiciones bloquean el ticket con `@Lock(PESSIMISTIC_WRITE)` (`findForUpdate`).

## Códigos HTTP

`200` OK, `201` creado, `400` validación (`errors` por campo), `401` no autenticado,
`403` sin permiso/propiedad, `404` inexistente, `409` conflicto de estado o unicidad.

## Reglas de frontend

- Sin modo offline/demo en el login: siempre contra la API real.
- `escapeHtml()` obligatorio en toda interpolación dentro de `innerHTML`.
- Diálogos: `if (!dialog.open) dialog.showModal()`.
- Prohibido `alert()` dentro de modales (y en general): errores inline (`role="alert"`).
- `http-client.js` adjunta `Authorization: Bearer`, extrae `payload.errors` (de `@Valid`),
  `payload.message` o `payload.error`, y en `401` limpia `sessionStorage` y redirige a
  `./index.html` salvo que ya esté en `/` o `/index.html`.
- `sidebar-toggle.js` aplica el guard de sesión/rol por página (`/` e `index.html` son públicos)
  y limpia `sessionStorage` en cualquier botón/enlace de cierre de sesión.
- Nunca guardar secretos en el código; el token vive solo en `sessionStorage`.

## Reglas de Seguridad, Modales y Validación Frontend

### Prevención de XSS

- `escapeHtml()`, exportada desde `Scripts/utils/shadow-styles.js`, es obligatoria en toda
  interpolación dinámica dentro de `innerHTML`: `err.message`, títulos, descripciones, nombres de
  usuario, comentarios, historial y valores de atributos.
- Siempre que sea posible, preferir `textContent` o `replaceChildren()` frente a `innerHTML`.

### Parámetros de ruta

- `encodeURIComponent()` es obligatorio en todo parámetro de ruta: `username`, `name`, `role`,
  `permission`, `id`, `ticketId`.

### Autenticación y login

- Sin modo offline, usuarios demo ni credenciales embebidas en el código.
- Si el identificador contiene `@`, se envía `{ email, identifier, password }`; si no,
  `{ username, identifier, password }` preservando mayúsculas y minúsculas.
- `<sd-change-password-modal>` recibe el `username` canónico devuelto por `/api/auth/login` o
  `/api/auth/me`, nunca el texto tecleado por el usuario.

### Guards de rol

- Existe una única función `homeForRole()` en `Scripts/modules/sidebar-toggle.js`, importada por
  `main.js` en `getRedirectUrlForRole`.
- `ADMIN` / `SUPERADMIN` → `superadmin.html`; `TECHNICIAN` / `TECH` / `TECNICO` →
  `technician.html`; cualquier otro rol, incluidos los personalizados → `user.html`.
- Prohibidas las ramas divergentes (por ejemplo, tratar `SUPPORT` como técnico en un solo archivo).

### Expiración del JWT (401)

- `config/http-client.js` ejecuta `sessionStorage.clear()` y redirige a `./index.html`, salvo que
  la página actual ya sea `/` o `/index.html`.

### Cierre de sesión global

- Todo enlace o botón de cierre de sesión (`a.superadmin-nav-link--danger`, `#nav-logout`) ejecuta
  `sessionStorage.clear()` antes de salir.

### Diálogos `<dialog>` seguros

- Apertura siempre con `if (!dialog.open) dialog.showModal()`.
- Nunca `alert()`, `confirm()` ni `prompt()` del navegador.
- Cierre por clic en el fondo: `if (e.target === dialog) dialog.close()`.
- `Escape` bloqueado (`cancel` → `e.preventDefault()`) durante los envíos y en el cambio de clave
  obligatorio (`voluntary: false`).
- Los errores se muestran inline dentro del modal con `role="alert"`.

### Validación alineada con el backend

| Regla | Valor | Dónde se aplica |
|---|---|---|
| `EMAIL_PATTERN` | `/^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/` | `index.html` / `main.js` y `new-user.validator.js` |
| `PASSWORD_PATTERN` | `/^(?=.*[A-Z])(?=.*[^a-zA-Z0-9\s]).{6,}$/` | registro, alta de usuarios y cambio de clave |
| `USERNAME_MIN` / `USERNAME_MAX` | `3` / `50` | registro, alta y edición de usuarios |
| Título de ticket | 5–150 caracteres | crear y editar ticket |
| Descripción de ticket | 10–2000 caracteres | crear y editar ticket |
| Categoría y prioridad | obligatorias | crear y editar ticket |
| Especialidad del técnico | máximo 100 caracteres | edición de técnico |

### Prioridades y categorías ES/EN

- Todos los mapas de etiquetas, estilos y orden aceptan las claves en inglés (`NETWORK`, `ACCESS`,
  `OTHER`, `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) y en español (`REDES`, `ACCESOS`, `OTROS`, `BAJA`,
  `MEDIA`, `ALTA`, `CRITICA`).

### Manejo uniforme de errores HTTP

| Estado | Mensaje |
|---|---|
| `0` (red caída) | "No se pudo conectar con el servidor de Service Desk." |
| `400` | `Object.values(payload.errors).join(" · ")`; si no hay `errors`, `payload.message` o `payload.error` |
| `403`, `404`, `409`, `500` | mensaje en español mostrado inline (`payload.message` o el texto por estado de `MESSAGES.errors.byStatus`) |
