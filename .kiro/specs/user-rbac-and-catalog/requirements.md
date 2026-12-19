# Requirements Document — User RBAC and Catalog

## Introduction

Esta spec cubre la identidad y el control de acceso de **Service Desk**: registro público,
autenticación JWT, perfil efectivo, cambio de contraseña obligatorio y voluntario, gestión de
usuarios, eliminación segura de técnicos, catálogo dinámico de roles y permisos, perfil técnico
y las vistas administrativas que consumen estos contratos.

Cada usuario tiene exactamente un rol (`user_role.username` único) y opcionalmente permisos
adicionales (`user_permission`). Las autoridades efectivas son `ROLE_<rol>` más la unión de
permisos del rol y permisos adicionales.

## Requirements

### REQ-01: Registro público
**User Story:** Como visitante, quiero crear mi cuenta, para poder reportar incidencias.
#### Acceptance Criteria
1. WHEN un visitante envía `POST /api/auth/register` con `username`, `email` y `password` válidos, THE SYSTEM SHALL crear el usuario con rol `USER`, `mustChangePassword = false`, email en minúsculas y responder `201` con `{ message, username, email, role }`.
2. IF el email no cumple `EMAIL_PATTERN` o la contraseña no cumple `PASSWORD_PATTERN`, THEN THE SYSTEM SHALL responder `400` con `errors` por campo.
3. IF el `username` o el `email` ya existen, THEN THE SYSTEM SHALL responder `409`.

### REQ-02: Inicio de sesión JWT
**User Story:** Como usuario registrado, quiero iniciar sesión con mi usuario o correo, para acceder a mis funciones.
#### Acceptance Criteria
1. WHEN se envía `POST /api/auth/login` con `identifier`, `username` o `email` y `password`, THE SYSTEM SHALL resolver el identificador priorizando `identifier` → `username` (preservando mayúsculas) → `email` (minúsculas) y autenticar con el `AuthenticationManager`.
2. WHEN las credenciales son válidas, THE SYSTEM SHALL responder `200` con `{ token, username, mustChangePassword }` usando el `username` canónico aunque se haya ingresado por correo.
3. IF el identificador o la contraseña están vacíos, THEN THE SYSTEM SHALL responder `400`.
4. IF las credenciales son inválidas o la cuenta está bloqueada/deshabilitada, THEN THE SYSTEM SHALL responder `401`.
5. THE SYSTEM SHALL no validar `PASSWORD_PATTERN` antes de autenticar.
6. THE SYSTEM SHALL firmar el JWT con HMAC256, emisor `security.jwt.issuer` y expiración `security.jwt.expiration` (`>= 1s`).

### REQ-03: Perfil y cambio de contraseña
**User Story:** Como usuario autenticado, quiero conocer mis permisos efectivos y cambiar mi clave, para operar con seguridad.
#### Acceptance Criteria
1. WHEN un usuario autenticado invoca `GET /api/auth/me`, THE SYSTEM SHALL responder `UserPermissionsDto { username, role, rolePermissions, additionalPermissions, effectivePermissions }`.
2. WHEN un usuario autenticado envía `POST /api/auth/change-password` con `currentPassword` correcta y `newPassword` distinta que cumple `PASSWORD_PATTERN`, THE SYSTEM SHALL actualizar la clave, poner `mustChangePassword = false` y responder `200`.
3. IF `currentPassword` es incorrecta, THEN THE SYSTEM SHALL responder `400`; IF `newPassword` es igual o no cumple el patrón, THEN `400`.
4. WHEN el login devuelve `mustChangePassword = true`, THE SYSTEM SHALL bloquear la navegación en el frontend con `<sd-change-password-modal>` (sin cierre por `Escape`) y cerrar sesión si el usuario cancela.

### REQ-04: Gestión de usuarios
**User Story:** Como administrador, quiero crear, consultar, actualizar, restablecer y eliminar usuarios, para mantener el directorio.
#### Acceptance Criteria
1. WHEN un principal con `USER_READ` invoca `GET /api/user/all`, THE SYSTEM SHALL devolver `UserDto[]` sin contraseñas.
2. WHEN un principal con `USER_CREATE` envía `POST /api/user/add`, THE SYSTEM SHALL crear el usuario con rol por defecto `USER`, `mustChangePassword = true` por defecto, validar `EMAIL_PATTERN`/`PASSWORD_PATTERN` y crear `TechnicianProfile` si el rol es `TECHNICIAN`; responde `201`.
3. IF la creación incluye `role`/`roles` no vacío sin `ROLE_ASSIGN`, o `additionalPermissions` no vacío sin `PERMISSION_ASSIGN`, THEN THE SYSTEM SHALL responder `403`; IF `roles` tiene más de un elemento o no coincide con `role`, THEN `400`.
4. WHEN un principal con `USER_UPDATE` envía `PUT /api/user/update`, THE SYSTEM SHALL aplicar una actualización parcial conservando los campos `null` (email con unicidad `409`, `locked`, `disabled`, `password`, `role`, `additionalPermissions`), crear `TechnicianProfile` si el rol pasa a `TECHNICIAN` y rechazar `roles: []` sin `role` con `400`.
5. IF la actualización incluye `role`/`roles` sin `ROLE_ASSIGN` o `additionalPermissions` sin `PERMISSION_ASSIGN`, THEN THE SYSTEM SHALL responder `403`.
6. WHEN un principal con `ROLE_ASSIGN` envía `POST /api/user/assignRole`, THE SYSTEM SHALL reemplazar el rol único y crear `TechnicianProfile` si es `TECHNICIAN`.
7. WHEN un principal con `PERMISSION_ASSIGN` envía `POST /api/user/assignPermission` o `DELETE /api/user/{username}/permissions/{permission}`, THE SYSTEM SHALL añadir o quitar el permiso adicional.
8. WHEN se invoca `GET /api/user/{username}/permissions` (`USER_READ`) o `GET /api/user/permissions` (`PERMISSION_ASSIGN`), THE SYSTEM SHALL devolver los permisos efectivos del usuario o el catálogo de nombres de permiso.
9. WHEN un principal con `USER_DELETE` envía `DELETE /api/user/delete/{name}`, THE SYSTEM SHALL eliminar en una transacción el `TechnicianProfile` (si existe) y luego el usuario; IF no existe, THEN `404`; IF tiene historial operativo, THEN revertir y responder `409`.
10. WHEN un principal con `USER_UPDATE` o rol `ADMIN` envía `POST /api/user/{username}/reset-password`, THE SYSTEM SHALL asignar la clave temporal (`Temporal123!` por defecto, validada con `PASSWORD_PATTERN`), `mustChangePassword = true`, `locked = false`, y responder `200` con `{ message, temporaryPassword, mustChangePassword }`.

### REQ-05: Catálogo dinámico de roles y permisos
**User Story:** Como administrador, quiero crear roles y permisos y combinarlos, para adaptar el control de acceso a la organización.
#### Acceptance Criteria
1. WHEN un principal con `ROLE_MANAGE` invoca `GET /api/roles`, THE SYSTEM SHALL devolver `RoleCatalogDto[] { name, permissions }`.
2. WHEN un principal con `ROLE_MANAGE` envía `POST /api/roles` con un nombre válido (`[A-Za-z][A-Za-z0-9_]{0,49}`), THE SYSTEM SHALL crear el rol en mayúsculas y responder `201`; IF incluye `permissions` no vacío sin `PERMISSION_MANAGE`, THEN `403`; IF ya existe, THEN `409`.
3. WHEN un principal con `PERMISSION_MANAGE` invoca `GET /api/permissions` o `POST /api/permissions`, THE SYSTEM SHALL listar o crear (`201`) permisos.
4. WHEN un principal con `ROLE_MANAGE` y `PERMISSION_MANAGE` invoca `PUT` o `DELETE /api/roles/{role}/permissions/{permission}`, THE SYSTEM SHALL vincular o desvincular el permiso del rol.
5. IF se intenta quitar un permiso base del rol `ADMIN`, THEN THE SYSTEM SHALL responder `409`.
6. WHEN la aplicación arranca, THE SYSTEM SHALL asegurar los 20 permisos base, los roles `ADMIN`, `TECHNICIAN`, `USER` con sus permisos y el usuario `superadmin` (`mustChangePassword = false`).
7. WHILE la base de datos sea PostgreSQL, THE SYSTEM SHALL ejecutar `UserRoleSchemaMigration` antes del bootstrap para migrar cuentas multi-rol heredadas a rol único.

### REQ-06: Perfil técnico
**User Story:** Como administrador, quiero gestionar la disponibilidad y especialidad de los técnicos, para asignar con criterio.
#### Acceptance Criteria
1. WHEN un `ADMIN` envía `PATCH /api/technicians/{username}` con `availabilityStatus` y/o `specialty` (máx. 100), THE SYSTEM SHALL actualizar el perfil y responder `TechnicianResponse`.
2. WHEN un `ADMIN` invoca `GET /api/technicians/available`, THE SYSTEM SHALL devolver los técnicos `AVAILABLE` ordenados por `activeTicketsCount` ascendente.
3. IF el usuario no es técnico, THEN THE SYSTEM SHALL responder `404`.

### REQ-07: Seguridad transversal
**User Story:** Como responsable de seguridad, quiero que toda la API esté protegida de forma uniforme, para evitar accesos indebidos.
#### Acceptance Criteria
1. THE SYSTEM SHALL permitir sin autenticación solo `/api/auth/login`, `/api/auth/register` y las rutas Swagger/OpenAPI.
2. IF una petición protegida llega sin token o con JWT inválido/expirado, THEN THE SYSTEM SHALL responder `401` JSON; IF falta autoridad, THEN `403` JSON.
3. WHEN `JwtFilter` recibe un token válido, THE SYSTEM SHALL recargar el usuario desde BD y rechazar cuentas deshabilitadas o bloqueadas.
4. THE SYSTEM SHALL aplicar CORS con los orígenes de `app.cors.allowed-origins`.

### REQ-08: Vistas administrativas y de acceso
**User Story:** Como usuario de Service Desk, quiero pantallas claras para iniciar sesión y administrar el acceso, para operar sin fricción.
#### Acceptance Criteria
1. WHEN se envía el formulario de `index.html`, THE SYSTEM SHALL enviar `{ email, identifier, password }` si el identificador contiene `@` o `{ username, identifier, password }` en otro caso, consultar `/api/auth/me`, guardar `authToken`, `userRole`, `username`, `currentUser` en `sessionStorage` y redirigir por rol (`superadmin.html`, `technician.html`, `user.html`).
2. WHEN se abre `#register-dialog`, THE SYSTEM SHALL validar email, `PASSWORD_PATTERN` y coincidencia con `#reg-confirm-password` antes de llamar a `/api/auth/register`.
3. WHEN se carga `newuser.html`, THE SYSTEM SHALL mostrar `<sd-user-list>` y `<sd-user-form-modal>` coordinados por `user-add-requested`/`user-created`, excluyendo del formulario los permisos heredados del rol elegido.
4. WHEN se carga `userlist.html`, THE SYSTEM SHALL mostrar `<sd-user-directory>` con usuarios no `ADMIN` ni `TECHNICIAN` y diálogos `#confirm-dialog`, `#edit-dialog` (chips de `effectivePermissions`) y `#reset-dialog` (muestra `temporaryPassword`).
5. WHEN se carga `roleselector.html`, THE SYSTEM SHALL mostrar `<sd-role-assignment>` con asignación de rol (protegiendo `ADMIN`), permisos individuales, confirmación de cambios sin guardar y catálogo para crear roles/permisos y alternar permisos por rol.
6. WHEN se carga `techguys.html`, THE SYSTEM SHALL mostrar `<sd-technician-directory>` con `#tech-edit-dialog` y `#confirm-dialog`.
7. WHILE no exista sesión o el rol no corresponda a la página, THE SYSTEM SHALL redirigir a `./index.html` desde `sidebar-toggle.js`, que además limpia `sessionStorage` al cerrar sesión e inyecta el botón "Cambiar clave".
