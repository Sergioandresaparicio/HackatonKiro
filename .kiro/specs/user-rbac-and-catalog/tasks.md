# Implementation Plan — User RBAC and Catalog

- [x] 1. Configurar proyecto y seguridad base
  _Verificado: `.\gradlew.bat clean test` (0 warnings) con `ServiceDeskApplicationTests` CP-01–CP-22 y `JwtUtilTests` en verde_
  - [x] 1.1 Crear proyecto Gradle `service-desk` (Spring Boot 4.1.1, Java 21, wrapper), `banner.txt`, `application*.properties` y `OpenApiConfig`
    _Requirements: REQ-07_
  - [x] 1.2 Crear `JwtProperties`, `JwtUtil` (HMAC256, issuer, expiración) y `JwtFilter`
    _Requirements: REQ-02, REQ-07_
  - [x] 1.3 Crear `SecurityConfig` (stateless, `permitAll` acotado, 401/403 JSON), `CorsConfig` y `ApiExceptionHandler`
    _Requirements: REQ-07_

- [x] 2. Implementar modelo y persistencia RBAC
  _Verificado: `.\gradlew.bat clean test` (0 warnings) con `ServiceDeskApplicationTests` CP-01–CP-22 y `JwtUtilTests` en verde_
  - [x] 2.1 Crear entidades `UserEntity`, `RoleEntity`, `PermissionEntity`, `UserRoleEntity` (`uk_user_role_username`), `RolePermissionEntity`, `UserPermissionEntity`
    _Requirements: REQ-04, REQ-05_
    _Nota: no existe `RolePermissionEntity`; el vínculo rol-permiso es un `@ManyToMany` sobre la tabla `role_permission` en `RoleEntity`_
  - [x] 2.2 Crear `UserCrudRepository` (`findForUpdate`, `findByEmail`, `existsByEmail`, `existsByEmailAndUsernameNot`) y repositorios CRUD de rol/permiso
    _Requirements: REQ-04_
  - [x] 2.3 Crear `UserMapper` y `UserRoleMapper` (MapStruct sin warnings) y el adaptador `UserRepository` con `EMAIL_PATTERN`/`PASSWORD_PATTERN`
    _Requirements: REQ-01, REQ-03, REQ-04_
  - [x] 2.4 Crear `UserRoles`, `SecurityBootstrapService`, `SecurityBootstrapConfig`, `UserRoleSchemaMigration` y `db/postgresql/single-role-and-user-permissions.sql`
    _Requirements: REQ-05_

- [x] 3. Implementar autenticación
  _Verificado: `.\gradlew.bat clean test` (0 warnings) con `ServiceDeskApplicationTests` CP-01–CP-22 y `JwtUtilTests` en verde_
  - [x] 3.1 Crear `UserSecurityService` (username → email en minúsculas) y DTOs `LoginDto`, `RegisterDto`, `ChangePasswordDto`, `LoginResponseDto`, `UserPermissionsDto`
    _Requirements: REQ-02, REQ-03_
  - [x] 3.2 Exponer `AuthController` (`register`, `login` sin regex previo, `change-password`, `me`)
    _Requirements: REQ-01, REQ-02, REQ-03_

- [x] 4. Implementar gestión de usuarios y catálogo
  _Verificado: `.\gradlew.bat clean test` (0 warnings) con `ServiceDeskApplicationTests` CP-01–CP-22 y `JwtUtilTests` en verde_
  - [x] 4.1 Exponer `UserController` (all, add, update parcial, assignRole, assignPermission, delete permission, permissions, delete, reset-password)
    _Requirements: REQ-04_
  - [x] 4.2 Eliminar técnicos de forma transaccional (perfil → usuario, `409` con historial operativo)
    _Requirements: REQ-04_
  - [x] 4.3 Exponer `SecurityCatalogController` (roles, permissions, vínculo rol-permiso, protección de `ADMIN`)
    _Requirements: REQ-05_
  - [x] 4.4 Exponer gestión de perfil técnico (`PATCH /api/technicians/{username}`, `GET /api/technicians/available`)
    _Requirements: REQ-06_

- [x] 5. Implementar frontend de acceso y administración
  - [x] 5.1 Crear `api.config.js`, `http-client.js`, constantes `messages.*.es.js` y servicios `user`, `role`, `permission`, `access`
    _Requirements: REQ-08_
  - [x] 5.2 Crear `index.html` con login, registro `#register-dialog` y `<sd-change-password-modal>` obligatorio
    _Requirements: REQ-02, REQ-03, REQ-08_
  - [x] 5.3 Crear `sidebar-toggle.js` con guard de sesión/rol, logout y botón "Cambiar clave"
    _Requirements: REQ-07, REQ-08_
  - [x] 5.4 Crear `newuser.html` (`<sd-user-list>`, `<sd-user-form-modal>`, `new-user.validator.js`, `user-view.mapper.js`)
    _Requirements: REQ-04, REQ-08_
  - [x] 5.5 Crear `userlist.html` (`<sd-user-directory>` con `#confirm-dialog`, `#edit-dialog`, `#reset-dialog`)
    _Requirements: REQ-04, REQ-08_
  - [x] 5.6 Crear `roleselector.html` (`<sd-role-assignment>`, `access-diff.js`, catálogo)
    _Requirements: REQ-05, REQ-08_
  - [x] 5.7 Crear `techguys.html` (`<sd-technician-directory>` con `#tech-edit-dialog` y `#confirm-dialog`)
    _Requirements: REQ-06, REQ-08_

- [x] 6. Pruebas
  _Verificado: `backend/src/test/java/com/servicedesk/api/` (22 + 2 pruebas, 0 fallos)_
  - [x] 6.1 `JwtUtilTests`: token válido (firma, emisor, expiración) y rechazo de expirado, emisor inválido y malformado
    _Requirements: REQ-02_
  - [x] 6.2 CP-01 a CP-04: Swagger, bootstrap superadmin, registro `201`, duplicado `409`, login `200`, sin token `401`
    _Requirements: REQ-01, REQ-02, REQ-07_
  - [x] 6.3 CP-18 a CP-20: catálogo de roles/permisos, update + reset-password + change-password, borrado de técnico con perfil
    _Requirements: REQ-03, REQ-04, REQ-05_
  - [x] 6.4 CP-22: login con mayúsculas, `401` JSON y permisos granulares en rol personalizado
    _Requirements: REQ-02, REQ-05, REQ-07_

- [ ] 7. Frontend de acceso — subtareas granulares
  - [x] 7.1 `config/http-client.js`: `apiRequest(path, { method, body, token, query })`, `ApiError { status, message, fieldErrors, payload }`, `extractMessage()` y `401` → `sessionStorage.clear()` + `./index.html`
    _Requirements: REQ-07, REQ-08_
  - [x] 7.2 `services/user.service.js` (`/api/user/all`, `add`, `update`, `delete/{name}`, `{username}/reset-password`, `{username}/permissions`) con `encodeURIComponent()`
    _Requirements: REQ-04, REQ-09_
  - [x] 7.3 `services/access.service.js` y `utils/access-diff.js`: `diffAccess()` y `applyAccessChanges()` en orden `assignRole` → `assignPermission` → `removePermission`
    _Requirements: REQ-04, REQ-09_
    _Verificado en vivo (PostgreSQL): `assignRole` → `TECHNICIAN`, `assignPermission`/`removePermission` de `REPORT_READ` con los servicios reales del frontend_
  - [x] 7.4 `services/role.service.js` (`isProtectedRole`, `listAssignableRoles`, CRUD de catálogo) y `services/permission.service.js` (fallback `403` → `/api/user/permissions` normalizado a `{ name }`)
    _Requirements: REQ-05, REQ-09_
    _Verificado en vivo: con un rol que solo tiene `PERMISSION_ASSIGN`, `GET /api/permissions` → `403` y `listPermissions()` devuelve 21 permisos `{ name }` desde `GET /api/user/permissions`_
  - [x] 7.5 `services/technician.service.js` (`/api/technicians`, `/available`, `PATCH /{username}`, baja vía `/api/user/delete/{name}`)
    _Requirements: REQ-06, REQ-09_
  - [x] 7.6 Login de `index.html`: payload `@` → `{ email, identifier, password }`, si no `{ username, identifier, password }`; `/api/auth/me`; `sessionStorage`; redirección con `homeForRole()` compartida
    _Requirements: REQ-02, REQ-08, REQ-09_
  - [x] 7.7 Modal `#register-dialog`: username 3–50, `EMAIL_PATTERN`, `PASSWORD_PATTERN`, `#reg-confirm-password`; `201` cierra y rellena `#username`; `400`/`409` inline
    _Requirements: REQ-01, REQ-09_
  - [x] 7.8 `<sd-change-password-modal>` y `#change-pwd-dialog`: `promptChangePassword()` → `Promise<boolean>`, modo obligatorio (Escape/fondo bloqueados, cancelar → logout) y voluntario (`#header-change-pwd-btn`)
    _Requirements: REQ-03, REQ-09_
  - [x] 7.9 `<sd-user-list>`: `toUserViews()`, insignias de rol, `<details>` de permisos, `user-add-requested`, `reload()`, `notify()`
    _Requirements: REQ-04, REQ-09_
  - [x] 7.10 `<sd-user-form-modal>` (`dialog.modal`): `open()`/`close()`, roles sin `ADMIN`, oculta permisos heredados, `mustChangePassword: true`, Escape bloqueado al enviar, `user-created`
    _Requirements: REQ-04, REQ-09_
  - [x] 7.11 `pages/new-user.js`: une `user-add-requested` → `form.open()` y `user-created` → `list.reload()` + `list.notify()`
    _Requirements: REQ-08, REQ-09_
  - [x] 7.12 `<sd-user-directory>`: filtro sin `ADMIN`/`TECHNICIAN` y modales `#confirm-dialog` (`404`/`409` inline), `#edit-dialog` (chips `effectivePermissions`) y `#reset-dialog` (`Temporal123!`, muestra `temporaryPassword`)
    _Requirements: REQ-04, REQ-09_
    _Filtro implementado con `portalForRole(u.role) === "user"` de `modules/sidebar-toggle.js`_
  - [x] 7.13 `<sd-role-assignment>`: rol `ADMIN` protegido, `dialog.confirm` (Descartar / Seguir editando con `autofocus`, Escape limpia `#pendingUsername`) y catálogo en vivo con reversión de casillas en `403`/`409`
    _Requirements: REQ-05, REQ-09_
  - [x] 7.14 `<sd-technician-directory>`: merge `/api/user/all` + `/api/technicians`, estados `AVAILABLE`/`BUSY`/`ON_LEAVE`/`OFFLINE`, `#tech-edit-dialog` (`specialty` máx. 100) y `#confirm-dialog` (`409` inline)
    _Requirements: REQ-06, REQ-09_
  - [ ] 7.15 Integración UI↔API: login de `superadmin` por usuario y por email, registro `201`/`409` y primer ingreso con cambio de clave obligatorio
    _Requirements: REQ-01, REQ-02, REQ-03, REQ-09_
    _Capa de servicios verificada en vivo (Node + backend `dev`): login de `superadmin` por usuario y por correo → `superadmin.html`, registro `201`/`409`, alta con `mustChangePassword: true`. Pendiente: recorrido en navegador del modal obligatorio_
  - [ ] 7.16 Integración UI↔API: alta, edición, reset y baja de usuarios; asignación de rol/permisos y catálogo; edición y baja de técnico con `409`
    _Requirements: REQ-04, REQ-05, REQ-06, REQ-09_
    _Capa de servicios verificada en vivo: alta, edición, reset (`Temporal123!`), rol/permisos, catálogo, perfil técnico `BUSY`, baja de técnico con ticket `409` y sin historial `200`. Pendiente: recorrido en navegador de los modales_
  - [ ] 7.17 Integración UI↔API: `401` con token expirado redirige a `index.html` y el guard de `sidebar-toggle.js` bloquea páginas de otro rol
    _Requirements: REQ-07, REQ-08_
    _Verificado en vivo con `http-client.js`: `401` limpia `sessionStorage` y llama `location.replace("./index.html")` desde una página protegida. Pendiente: guard de `sidebar-toggle.js` en navegador_
