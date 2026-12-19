# Implementation Plan — User RBAC and Catalog

- [ ] 1. Configurar proyecto y seguridad base
  - [ ] 1.1 Crear proyecto Gradle `service-desk` (Spring Boot 4.1.1, Java 21, wrapper), `banner.txt`, `application*.properties` y `OpenApiConfig`
    _Requirements: REQ-07_
  - [ ] 1.2 Crear `JwtProperties`, `JwtUtil` (HMAC256, issuer, expiración) y `JwtFilter`
    _Requirements: REQ-02, REQ-07_
  - [ ] 1.3 Crear `SecurityConfig` (stateless, `permitAll` acotado, 401/403 JSON), `CorsConfig` y `ApiExceptionHandler`
    _Requirements: REQ-07_

- [ ] 2. Implementar modelo y persistencia RBAC
  - [ ] 2.1 Crear entidades `UserEntity`, `RoleEntity`, `PermissionEntity`, `UserRoleEntity` (`uk_user_role_username`), `RolePermissionEntity`, `UserPermissionEntity`
    _Requirements: REQ-04, REQ-05_
  - [ ] 2.2 Crear `UserCrudRepository` (`findForUpdate`, `findByEmail`, `existsByEmail`, `existsByEmailAndUsernameNot`) y repositorios CRUD de rol/permiso
    _Requirements: REQ-04_
  - [ ] 2.3 Crear `UserMapper` y `UserRoleMapper` (MapStruct sin warnings) y el adaptador `UserRepository` con `EMAIL_PATTERN`/`PASSWORD_PATTERN`
    _Requirements: REQ-01, REQ-03, REQ-04_
  - [ ] 2.4 Crear `UserRoles`, `SecurityBootstrapService`, `SecurityBootstrapConfig`, `UserRoleSchemaMigration` y `db/postgresql/single-role-and-user-permissions.sql`
    _Requirements: REQ-05_

- [ ] 3. Implementar autenticación
  - [ ] 3.1 Crear `UserSecurityService` (username → email en minúsculas) y DTOs `LoginDto`, `RegisterDto`, `ChangePasswordDto`, `LoginResponseDto`, `UserPermissionsDto`
    _Requirements: REQ-02, REQ-03_
  - [ ] 3.2 Exponer `AuthController` (`register`, `login` sin regex previo, `change-password`, `me`)
    _Requirements: REQ-01, REQ-02, REQ-03_

- [ ] 4. Implementar gestión de usuarios y catálogo
  - [ ] 4.1 Exponer `UserController` (all, add, update parcial, assignRole, assignPermission, delete permission, permissions, delete, reset-password)
    _Requirements: REQ-04_
  - [ ] 4.2 Eliminar técnicos de forma transaccional (perfil → usuario, `409` con historial operativo)
    _Requirements: REQ-04_
  - [ ] 4.3 Exponer `SecurityCatalogController` (roles, permissions, vínculo rol-permiso, protección de `ADMIN`)
    _Requirements: REQ-05_
  - [ ] 4.4 Exponer gestión de perfil técnico (`PATCH /api/technicians/{username}`, `GET /api/technicians/available`)
    _Requirements: REQ-06_

- [ ] 5. Implementar frontend de acceso y administración
  - [ ] 5.1 Crear `api.config.js`, `http-client.js`, constantes `messages.*.es.js` y servicios `user`, `role`, `permission`, `access`
    _Requirements: REQ-08_
  - [ ] 5.2 Crear `index.html` con login, registro `#register-dialog` y `<sd-change-password-modal>` obligatorio
    _Requirements: REQ-02, REQ-03, REQ-08_
  - [ ] 5.3 Crear `sidebar-toggle.js` con guard de sesión/rol, logout y botón "Cambiar clave"
    _Requirements: REQ-07, REQ-08_
  - [ ] 5.4 Crear `newuser.html` (`<sd-user-list>`, `<sd-user-form-modal>`, `new-user.validator.js`, `user-view.mapper.js`)
    _Requirements: REQ-04, REQ-08_
  - [ ] 5.5 Crear `userlist.html` (`<sd-user-directory>` con `#confirm-dialog`, `#edit-dialog`, `#reset-dialog`)
    _Requirements: REQ-04, REQ-08_
  - [ ] 5.6 Crear `roleselector.html` (`<sd-role-assignment>`, `access-diff.js`, catálogo)
    _Requirements: REQ-05, REQ-08_
  - [ ] 5.7 Crear `techguys.html` (`<sd-technician-directory>` con `#tech-edit-dialog` y `#confirm-dialog`)
    _Requirements: REQ-06, REQ-08_

- [ ] 6. Pruebas
  - [ ] 6.1 `JwtUtilTests`: token válido (firma, emisor, expiración) y rechazo de expirado, emisor inválido y malformado
    _Requirements: REQ-02_
  - [ ] 6.2 CP-01 a CP-04: Swagger, bootstrap superadmin, registro `201`, duplicado `409`, login `200`, sin token `401`
    _Requirements: REQ-01, REQ-02, REQ-07_
  - [ ] 6.3 CP-18 a CP-20: catálogo de roles/permisos, update + reset-password + change-password, borrado de técnico con perfil
    _Requirements: REQ-03, REQ-04, REQ-05_
  - [ ] 6.4 CP-22: login con mayúsculas, `401` JSON y permisos granulares en rol personalizado
    _Requirements: REQ-02, REQ-05, REQ-07_
