# Requirements Document — User RBAC and Catalog

## Introduction

Esta spec cubre la identidad y el control de acceso de **Service Desk**: registro público,
autenticación JWT, perfil efectivo, cambio de contraseña obligatorio y voluntario, gestión de
usuarios, eliminación segura de técnicos, catálogo dinámico de roles y permisos, perfil técnico
y las vistas administrativas que consumen estos contratos.

Cada usuario tiene exactamente un rol (`user_role.username` único) y opcionalmente permisos
adicionales (`user_permission`). Las autoridades efectivas son `ROLE_<rol>` más la unión de
permisos del rol y permisos adicionales.

REQ-01 a REQ-07 describen el contrato del backend. REQ-08 resume las vistas y REQ-09 detalla el
comportamiento de cada página, Web Component `sd-*` y modal `<dialog>` del frontend estático
(spec `static-frontend-web-components`).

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

### REQ-09: Componentes UI de acceso y administración (detalle)
**User Story:** Como administrador y como usuario final, quiero que cada pantalla y modal de acceso se comporte de forma predecible y segura, para operar el RBAC sin errores ni ambigüedades.
#### Acceptance Criteria

**Login (`index.html` / `main.js`)**
1. WHEN se envía `#login-form` con un identificador que contiene `@`, THE SYSTEM SHALL enviar `POST /api/auth/login` con `{ email, identifier, password }`; en otro caso SHALL enviar `{ username, identifier, password }` preservando mayúsculas y minúsculas.
2. WHEN el login responde `200`, THE SYSTEM SHALL invocar `GET /api/auth/me` con el token y guardar en `sessionStorage` `authToken`, `userRole`, `username` (canónico) y `currentUser` (JSON de `UserPermissionsDto`).
3. WHEN la sesión queda guardada y no se requiere cambio de clave, THE SYSTEM SHALL redirigir a `"./" + homeForRole(userRole)`, usando la única función `homeForRole()` exportada por `modules/sidebar-toggle.js`.
4. IF el login responde `400` o `401` o la red falla, THEN THE SYSTEM SHALL mostrar el mensaje en español inline con `role="alert"` sin usar `alert()`.

**Registro (`#register-dialog`)**
5. WHEN se envía el formulario de `#register-dialog`, THE SYSTEM SHALL validar `username` de 3 a 50 caracteres, `EMAIL_PATTERN`, `PASSWORD_PATTERN` y la coincidencia con `#reg-confirm-password` antes de llamar a `POST /api/auth/register`, mostrando cada error bajo su campo.
6. WHEN el registro responde `201`, THE SYSTEM SHALL cerrar `#register-dialog` y rellenar `#username` del formulario de login con el usuario creado.
7. IF el registro responde `400` o `409`, THEN THE SYSTEM SHALL mostrar los errores por campo o el mensaje inline dentro del diálogo sin cerrarlo.
8. WHILE el registro se está enviando, THE SYSTEM SHALL bloquear `Escape` y deshabilitar el botón de envío.

**Cambio de contraseña (`<sd-change-password-modal>`)**
9. THE SYSTEM SHALL exponer `promptChangePassword({ token, username, currentPassword = "", voluntary = false })` que devuelve `Promise<boolean>` (`true` si se cambió la clave, `false` si se canceló).
10. WHILE `voluntary` es `false`, THE SYSTEM SHALL bloquear el cierre de `#change-pwd-dialog` por `Escape` y por clic en el fondo; WHEN el usuario pulsa *Cancelar*, THE SYSTEM SHALL ejecutar `sessionStorage.clear()` y recargar `index.html`.
11. WHEN el usuario pulsa `#header-change-pwd-btn` en una página autenticada, THE SYSTEM SHALL abrir el modal con `voluntary: true`, cancelable con *Cancelar*, `Escape` o clic en el fondo.
12. WHEN se envía el modal, THE SYSTEM SHALL validar `PASSWORD_PATTERN`, que la nueva clave sea distinta de la actual y que coincida con su confirmación, llamar a `POST /api/auth/change-password` y mostrar los errores `400` inline con `role="alert"`.

**Listado de usuarios (`<sd-user-list>`, `newuser.html`)**
13. WHEN se carga `<sd-user-list>`, THE SYSTEM SHALL obtener `GET /api/user/all` y `GET /api/roles`, transformarlos con `toUserViews(users, rolesCatalog)` y mostrar cada usuario con una insignia de rol y sus permisos dentro de un elemento `<details>`.
14. WHEN el administrador pulsa el botón de alta, THE SYSTEM SHALL emitir el `CustomEvent` `user-add-requested` con `{ bubbles: true, composed: true }`.
15. THE SYSTEM SHALL exponer `reload()`, que vuelve a cargar la lista, y `notify(message)`, que muestra un aviso de éxito no bloqueante con `role="status"`.

**Alta de usuario (`<sd-user-form-modal>`)**
16. THE SYSTEM SHALL exponer `open()` y `close()` sobre un `dialog.modal` del Shadow DOM, abierto con `if (!dialog.open) dialog.showModal()`.
17. WHEN se abre el formulario, THE SYSTEM SHALL listar los roles asignables sin `ADMIN` y, al elegir un rol, ocultar los permisos que ese rol ya hereda.
18. WHEN se envía el formulario válido según `validateNewUser()`, THE SYSTEM SHALL llamar a `POST /api/user/add` con `mustChangePassword: true` por defecto y, ante `201`, cerrar el modal y emitir `user-created` con `{ bubbles: true, composed: true }`.
19. WHILE el alta se está enviando, THE SYSTEM SHALL bloquear `Escape`; IF el backend responde `400`, `403` o `409`, THEN THE SYSTEM SHALL mostrar los errores inline sin cerrar el modal.

**Directorio de usuarios (`<sd-user-directory>`, `userlist.html`)**
20. WHEN se carga `<sd-user-directory>`, THE SYSTEM SHALL mostrar solo los usuarios cuyo rol no es `ADMIN` ni `TECHNICIAN`.
21. WHEN se confirma la eliminación en `#confirm-dialog`, THE SYSTEM SHALL llamar a `DELETE /api/user/delete/{name}` y, IF responde `404` o `409`, THEN mostrar el mensaje inline dentro del diálogo.
22. WHEN se abre `#edit-dialog`, THE SYSTEM SHALL cargar `GET /api/user/{username}/permissions`, mostrar `effectivePermissions` como chips y permitir editar `email`, `role` (sin `ADMIN`), contraseña opcional, `locked` y `disabled`, enviando `PUT /api/user/update` solo con los campos informados.
23. WHEN se confirma `#reset-dialog`, THE SYSTEM SHALL llamar a `POST /api/user/{username}/reset-password` con la clave temporal opcional (por defecto `Temporal123!`) y mostrar el `temporaryPassword` devuelto.

**Asignación de acceso y catálogo (`<sd-role-assignment>`, `roleselector.html`)**
24. WHEN se guardan los cambios de un usuario, THE SYSTEM SHALL calcular `diffAccess(original, edited)` y ejecutar `applyAccessChanges(username, diff)`: primero `assignRole` si cambió el rol, después cada `assignPermission` y por último cada `removePermission`, en serie.
25. THE SYSTEM SHALL proteger el rol `ADMIN`: no se ofrece como rol asignable ni se permite cambiar el rol de un usuario `ADMIN`.
26. WHEN el administrador cambia de usuario con cambios sin guardar, THE SYSTEM SHALL abrir `dialog.confirm` con los botones *Descartar* y *Seguir editando* (este con `autofocus`); WHEN se pulsa `Escape`, THE SYSTEM SHALL cerrar el diálogo y limpiar `#pendingUsername`.
27. WHEN el administrador crea un rol o un permiso en el catálogo, THE SYSTEM SHALL llamar a `POST /api/roles` o `POST /api/permissions` y refrescar el catálogo sin recargar la página.
28. WHEN el administrador marca o desmarca un permiso de un rol, THE SYSTEM SHALL llamar a `PUT` o `DELETE /api/roles/{role}/permissions/{permission}`; IF responde `403` o `409`, THEN THE SYSTEM SHALL revertir la casilla y mostrar el mensaje inline.

**Directorio de técnicos (`<sd-technician-directory>`, `techguys.html`)**
29. WHEN se carga `<sd-technician-directory>`, THE SYSTEM SHALL combinar `GET /api/user/all` y `GET /api/technicians` por `username` y mostrar la disponibilidad `AVAILABLE`, `BUSY`, `ON_LEAVE` u `OFFLINE`, la especialidad y `activeTicketsCount`.
30. WHEN se guarda `#tech-edit-dialog`, THE SYSTEM SHALL enviar `PATCH /api/technicians/{username}` con `availabilityStatus` y `specialty` (`maxlength="100"`).
31. WHEN se confirma `#confirm-dialog`, THE SYSTEM SHALL llamar a `DELETE /api/user/delete/{name}`; IF responde `409` por historial operativo, THEN THE SYSTEM SHALL mostrar el mensaje inline sin cerrar el diálogo.
