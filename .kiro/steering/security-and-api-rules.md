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
- El frontend usa la misma regla en `new-user.validator.js`, `index.html` (registro) y
  `sd-change-password-modal` (vía `Scripts/validators/password.validator.js`).
- Nombres de roles y permisos del catálogo: `[A-Za-z][A-Za-z0-9_]{0,49}`.

## Autorización

- `SecurityConfig`: `permitAll()` **solo** en `/api/auth/login`, `/api/auth/register`,
  `/swagger-ui.html`, `/swagger-ui/**`, `/v3/api-docs`, `/v3/api-docs/**`, `/v3/api-docs.yaml`.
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
