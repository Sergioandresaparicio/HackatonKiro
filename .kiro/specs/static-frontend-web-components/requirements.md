# Requirements Document

## Introduction

Esta spec cubre la construcción, conexión, prueba y auditoría del sitio estático `frontend/` de
**Service Desk** y la extensión de la configuración `.kiro/` existente con las reglas del frontend.
El sitio se sirve por HTTP local en el puerto `5500`, no usa frameworks, bundlers ni `npm install`,
y consume los 34 endpoints lógicos del backend Spring Boot en `http://localhost:8051`.

Alcance:

- Extender (sin borrar reglas de backend) `.kiro/steering/*.md`, las specs
  `ticket-lifecycle-and-assignment` y `user-rbac-and-catalog`, los hooks `*.kiro.hook` y las
  skills `*/SKILL.md`, y verificar `.kiro/settings/mcp.json`.
- Crear 18 assets, 23 hojas CSS, 42 módulos JS (12 Web Components `sd-*` + `RevenueChart`),
  11 modales `<dialog>` y 12 páginas HTML.
- Actualizar `README.md` y cerrar con una auditoría sin hallazgos abiertos y un commit por hito.

Fuera de alcance: cambios funcionales en `backend/` (salvo correcciones de defectos detectados por
la auditoría que el usuario apruebe) y `git push`.

## Glossary

- **Frontend**: sitio estático en `frontend/` compuesto por páginas HTML, hojas CSS, assets SVG/PNG y módulos ES nativos.
- **Static_Server**: servidor HTTP local que sirve `frontend/` en `http://localhost:5500` (`npx serve frontend -l 5500`, `python -m http.server 5500` o Live Server).
- **Backend_API**: API REST de Service Desk en `http://localhost:8051` con contrato OpenAPI en `/v3/api-docs`.
- **Http_Client**: módulo `frontend/Scripts/config/http-client.js` que expone `apiRequest()` y `ApiError`.
- **Api_Services**: módulos `frontend/Scripts/services/*.service.js` (`user`, `role`, `permission`, `access`, `ticket`, `technician`).
- **Session_Store**: `sessionStorage` del navegador con las claves `authToken`, `userRole`, `username` y `currentUser`.
- **Session_Guard**: lógica de `frontend/Scripts/modules/sidebar-toggle.js` (`homeForRole`, `enforceSessionGuard`) que protege cada página autenticada.
- **Login_Controller**: módulo `frontend/Scripts/main.js` (con `modules/login-form.js` y `modules/password-toggle.js`) que gestiona `index.html`.
- **Role_Router**: función de clasificación de rol compartida por `getRedirectUrlForRole` (main.js) y `homeForRole` (sidebar-toggle.js).
- **Shadow_Styles**: módulo `frontend/Scripts/utils/shadow-styles.js` que exporta `attachStyles(root, componentCss)` y `escapeHtml(value)`.
- **Validators**: módulo `frontend/Scripts/validators/new-user.validator.js` con `USERNAME_MIN`, `USERNAME_MAX`, `PASSWORD_MIN`, `EMAIL_PATTERN` y `PASSWORD_PATTERN`.
- **Messages**: módulos `frontend/Scripts/constants/messages*.es.js` con textos en español y mapas de etiquetas ES/EN.
- **Web_Component**: Custom Element con prefijo `sd-` definido en `frontend/Scripts/components/` que usa Shadow DOM abierto.
- **Revenue_Chart**: clase `RevenueChart` de `frontend/Scripts/components/revenue-chart.js` montada desde `<template id="revenue-chart-template">` en `superadmin.html`.
- **Modal**: elemento `<dialog>` nativo; el catálogo contiene 11 modales: `#register-dialog`, `#change-pwd-dialog`, `dialog.modal` (form de usuario), `#confirm-dialog` y `#edit-dialog` y `#reset-dialog` (directorio de usuarios), `dialog.confirm` (asignación de roles), `#confirm-dialog` y `#tech-edit-dialog` (directorio de técnicos), `#ticket-modal` y `#mt-modal`.
- **Change_Password_Modal**: Web_Component `<sd-change-password-modal>` con el método `promptChangePassword()`.
- **Admin_Portal**: páginas `superadmin.html`, `newuser.html`, `userlist.html`, `roleselector.html`, `techguys.html`, `assignation.html` y `ticketlist.html`.
- **Technician_Portal**: página `technician.html` con las vistas por hash `#overview`, `#assigned-tickets`, `#resolved-tickets` y `#general-queue` gestionadas por `modules/technician-nav.js`.
- **User_Portal**: páginas `user.html`, `create-ticket.html` y `my-tickets.html`, usadas por el rol `USER` y por roles personalizados.
- **Page_Shell**: estructura DOM compartida de las páginas autenticadas (`[data-shell]`, `<aside id="sidebar" data-sidebar>`, `[data-sidebar-backdrop]`, `[data-sidebar-toggle]`, `.app-header__crumbs`, `.app-header__user`, `#header-role`, `#header-avatar`).
- **Kiro_Config**: archivos versionados en `.kiro/` (steering, specs, hooks, skills, settings/mcp.json).
- **Audit_Loop**: secuencia de verificaciones finales (sintaxis, rutas exact-case, seguridad, modales, cobertura de endpoints, marca, sincronización Kiro, Git) repetida hasta una pasada sin ediciones.
- **Visual_State**: uno de los cuatro estados de presentación de datos: `loading`, `empty`, `error` (con botón Reintentar) y `data`.

## Requirements

### Requirement 1: Extensión de la configuración Kiro existente

**User Story:** Como arquitecto frontend, quiero que `.kiro/` documente las reglas del frontend estático sin perder las reglas de backend, para que todo agente y revisor trabaje con el mismo contrato.

#### Acceptance Criteria

1. WHEN se extiende Kiro_Config, THE Frontend SHALL conservar sin eliminar cada regla, requisito y tarea de backend existente en `.kiro/steering/*.md`, `.kiro/specs/**` y `.kiro/skills/*/SKILL.md`.
2. THE Kiro_Config SHALL incluir en `.kiro/steering/product.md` la sección `## Experiencia Web Estática y Flujos UI` con los 3 portales por rol (Admin_Portal de 7 páginas, Technician_Portal de 1 página con 4 vistas por hash, User_Portal de 3 páginas), la vista pública `index.html`, el flujo de cambio de clave obligatorio y voluntario y los Visual_State en español.
3. THE Kiro_Config SHALL incluir en `.kiro/steering/tech.md` la sección `## Frontend Estático (Zero-Build Web Components)` con el servido por Static_Server, la prohibición de `file://`, el stack permitido y la prohibición de bundlers, `package.json`, `node_modules/` en `frontend/`, CSS por CDN y frameworks SPA.
4. THE Kiro_Config SHALL incluir en `.kiro/steering/structure.md` la sección `## Estructura Detallada del Frontend Estático` con el árbol de 12 páginas, 18 assets, 23 hojas CSS y 42 módulos JS, la regla case-sensitive y las convenciones de prefijo `sd-` y `--sd-*`.
5. THE Kiro_Config SHALL incluir en `.kiro/steering/security-and-api-rules.md` la sección `## Reglas de Seguridad, Modales y Validación Frontend` con las reglas de XSS, `encodeURIComponent()`, login, Role_Router, expiración 401, logout global, Modal seguro, patrones de validación y mapas ES/EN.
6. THE Kiro_Config SHALL añadir en `requirements.md`, `design.md` y `tasks.md` de `ticket-lifecycle-and-assignment` los criterios EARS, el diagrama `flowchart LR` Página HTML → Web_Component → Api_Services → Http_Client → Backend_API, el contrato de `attachStyles()`, la tabla de estados/modales y las subtareas de UI trazadas a `REQ-*`.
7. THE Kiro_Config SHALL añadir en `requirements.md`, `design.md` y `tasks.md` de `user-rbac-and-catalog` los criterios EARS de `index.html`, Change_Password_Modal, `<sd-user-list>`, `<sd-user-form-modal>`, `<sd-user-directory>`, `<sd-role-assignment>` y `<sd-technician-directory>`, el flujo `CustomEvent`, `access-diff.js`, el fallback de permisos en `403` y el uso de Session_Store.
8. THE Kiro_Config SHALL contener el hook `frontend-syntax-and-case-check.kiro.hook` con patrones `frontend/**/*.js`, `frontend/**/*.html` y `frontend/**/*.css` y un prompt que verifique `node --check`, rutas exact-case, ausencia de `alert(`/`confirm(`/`prompt(`, guarda `.open` antes de `.showModal()` y `escapeHtml()` en `innerHTML`.
9. THE Kiro_Config SHALL contener el hook `spec-tasks-sync.kiro.hook` con un prompt que verifique la sincronización de `.kiro/specs/**/tasks.md` y de la matriz de 34 endpoints.
10. THE Kiro_Config SHALL contener el hook `full-audit-manual.kiro.hook` con un prompt que ejecute la skill `servicedesk-full-audit` incluyendo la auditoría de Modal y de servido estático.
11. THE Kiro_Config SHALL ampliar `webcomponent-shadow-ui/SKILL.md`, `servicedesk-endpoint-contract/SKILL.md` y `servicedesk-full-audit/SKILL.md` con las plantillas y comprobaciones del frontend, conservando un frontmatter YAML válido con `name` y `description`.
12. WHEN se revisa `.kiro/settings/mcp.json`, THE Kiro_Config SHALL conservar los servidores `postgres`, `fetch` y `context7` sin cambios de credenciales.

### Requirement 2: Contraste del contrato real del backend

**User Story:** Como ingeniero UI, quiero contrastar cada endpoint y DTO con el contrato real antes de escribir servicios, para no consumir rutas inexistentes.

#### Acceptance Criteria

1. WHEN Backend_API responde en `http://localhost:8051/v3/api-docs`, THE Frontend SHALL contrastar rutas, métodos y esquemas DTO de Api_Services mediante el MCP `fetch` antes de implementarlos.
2. IF Backend_API no responde o el binario MCP no está disponible, THEN THE Frontend SHALL usar como contrato los controladores y DTOs de `backend/src/main/java` e informar explícitamente al usuario que el contraste en vivo no se ejecutó.
3. THE Frontend SHALL no inventar salidas de herramientas MCP ni de Backend_API en ningún informe.

### Requirement 3: Sitio estático sin build

**User Story:** Como operador, quiero servir el frontend como archivos estáticos, para desplegarlo sin herramientas de compilación.

#### Acceptance Criteria

1. THE Frontend SHALL estar compuesto solo por HTML5 semántico, CSS3 con custom properties `--sd-*` y JavaScript ES6+ cargado con `<script type="module">`.
2. THE Frontend SHALL no contener `package.json`, `node_modules/`, archivos de configuración de bundler, frameworks SPA ni hojas CSS cargadas desde CDN.
3. THE Frontend SHALL contener exactamente las 12 páginas `index.html`, `superadmin.html`, `newuser.html`, `userlist.html`, `roleselector.html`, `techguys.html`, `assignation.html`, `ticketlist.html`, `technician.html`, `user.html`, `create-ticket.html` y `my-tickets.html`.
4. THE Frontend SHALL contener exactamente 42 módulos JS distribuidos en `Scripts/main.js`, `config/` (2), `constants/` (6), `mappers/` (1), `modules/` (5), `pages/` (4), `services/` (6), `utils/` (3), `validators/` (1) y `components/` (13).
5. THE Frontend SHALL referenciar cada `<script src>`, `<link href>`, `<img src>`, `import` relativo, `@import` CSS y argumento de `attachStyles()` con una ruta que coincida exactamente, en mayúsculas y minúsculas, con el archivo en disco.
6. WHEN una página se abre a través de Static_Server en `http://localhost:5500`, THE Frontend SHALL cargar todos sus módulos y hojas sin errores 404.

### Requirement 4: Sistema visual y assets

**User Story:** Como usuario de Service Desk, quiero una identidad visual coherente, para reconocer la plataforma en todas las vistas.

#### Acceptance Criteria

1. THE Frontend SHALL contener 18 assets: `Assets/favicon.svg`, 14 iconos SVG en `Assets/Icons/` (`assign-user-plus`, `assign`, `calendar`, `dashboard`, `icon-visibility`, `logout`, `menu`, `newuser`, `search`, `shieldlock`, `technician`, `user-logo`, `user`, `users`) y `Assets/Static/Logo1.svg`, `Assets/Static/Logo2.svg` y `Assets/Static/logo-brand.png`.
2. THE Frontend SHALL definir en `stylesheet/tokens.css` las superficies `--sd-color-surface-canvas: #010e24`, `--sd-color-surface-navy-deep: #011e44`, `--sd-color-surface-card: #062654` y `--sd-color-surface-elevated: #0c326d`.
3. THE Frontend SHALL definir en `stylesheet/tokens.css` las señales `--sd-color-signal-coral: #e75c69`, `--sd-color-signal-coral-glow: #ff6b79` y `--sd-color-signal-coral-muted: rgba(231, 92, 105, 0.15)`, los neutros `--sd-color-slate-titanium-100: #f1f5f9`, `--sd-color-slate-titanium-300: #cbd5e1` y `--sd-color-slate-titanium-500: #64748b`, y los colores de datos `#22d3ee`, `#9d7cff`, `#34d399`, `#fbbf24` y `#f472b6`.
4. THE Frontend SHALL definir tipografías `Hanken Grotesk`, `Inter` y `JetBrains Mono` con fallbacks de sistema sin depender de un CDN externo.
5. THE Frontend SHALL definir espaciado en ritmo de 8px (`--sd-space-xs` a `--sd-space-2xl`), radios (`--sd-radius-sm` a `--sd-radius-xl`), `--sd-elevation-float`, `--sd-login-card-width`, `--sd-login-page-max` y `--sd-login-brand-max`.
6. THE Frontend SHALL ordenar los `@import` de `stylesheet/main.css` como `tokens.css`, `base.css`, `components/card.css`, `components/field.css`, `components/button.css`, `components/app-header.css`, `components/revenue-chart.css`, `components/role-dashboard.css`, `layouts/login.css`, `layouts/superadmin.css` y `layouts/user.css`.
7. THE Frontend SHALL contener 17 hojas en `stylesheet/components/` y 3 en `stylesheet/layouts/`, para un total de 23 hojas CSS.
8. THE Frontend SHALL mostrar en Page_Shell la marca `.superadmin-brand__name` con el texto `SERVICE DESK`.

### Requirement 5: Estilos en Shadow DOM y sanitización

**User Story:** Como desarrollador, quiero utilidades compartidas para estilos encapsulados y escape de HTML, para que todos los componentes sean consistentes y seguros.

#### Acceptance Criteria

1. WHEN un Web_Component llama `attachStyles(root, componentCss)`, THE Shadow_Styles SHALL resolver las URLs con `new URL("../../stylesheet/", import.meta.url)` e inyectar `main.css`, `components/shadow-theme.css` y `components/<componentCss>` en el Shadow Root.
2. WHEN todas las hojas inyectadas disparan `load` o `error`, THE Shadow_Styles SHALL resolver la `Promise` devuelta por `attachStyles()`.
3. WHEN `escapeHtml(value)` recibe un valor, THE Shadow_Styles SHALL convertirlo a texto y reemplazar `&`, `<`, `>`, `"` y `'` por sus entidades HTML.
4. IF `escapeHtml(value)` recibe `null` o `undefined`, THEN THE Shadow_Styles SHALL devolver una cadena vacía.

### Requirement 6: Cliente HTTP y manejo de errores

**User Story:** Como usuario, quiero mensajes de error claros en español, para entender qué falló sin ver errores técnicos.

#### Acceptance Criteria

1. THE Frontend SHALL definir en `config/api.config.js` `API_BASE_URL = "http://localhost:8051"` y `TOKEN_STORAGE_KEY = "authToken"`.
2. WHEN Api_Services invocan `apiRequest()` con sesión activa, THE Http_Client SHALL adjuntar la cabecera `Authorization: Bearer <authToken>` y `Content-Type: application/json` cuando exista cuerpo.
3. WHERE una llamada recibe un token explícito (login, register, `/api/auth/me` y cambio de clave inicial), THE Http_Client SHALL usar ese token en lugar del almacenado en Session_Store.
4. IF la red no responde, THEN THE Http_Client SHALL lanzar `ApiError` con `status = 0` y un mensaje de conexión en español.
5. IF Backend_API responde `400` con `payload.errors`, THEN THE Http_Client SHALL lanzar `ApiError` con `fieldErrors` igual a ese mapa y `message` igual a los valores concatenados con `" · "`.
6. IF Backend_API responde un error sin `payload.errors`, THEN THE Http_Client SHALL usar `payload.message`, luego `payload.error` y luego el mensaje de `MESSAGES.errors.byStatus[status]`.
7. IF Backend_API responde `401` y la ruta actual no es `/` ni `/index.html`, THEN THE Http_Client SHALL ejecutar `sessionStorage.clear()` y redirigir a `./index.html`.
8. IF Backend_API responde `403`, `404`, `409` o `500`, THEN THE Http_Client SHALL lanzar `ApiError` con un mensaje en español apto para mostrarse inline.
9. THE Api_Services SHALL aplicar `encodeURIComponent()` a cada parámetro de ruta (`username`, `name`, `role`, `permission`, `id`, `ticketId`).

### Requirement 7: Sesión, enrutamiento por rol y logout

**User Story:** Como usuario autenticado, quiero llegar siempre al portal de mi rol y que mi sesión se cierre por completo, para no acceder a vistas ajenas.

#### Acceptance Criteria

1. THE Role_Router SHALL clasificar `ADMIN` y `SUPERADMIN` hacia `superadmin.html`, `TECHNICIAN`, `TECH` y `TECNICO` hacia `technician.html`, y cualquier otro rol, incluidos los roles personalizados, hacia `user.html`.
2. THE Login_Controller and THE Session_Guard SHALL importar la misma función de clasificación del Role_Router sin ramas de rol adicionales en ninguno de los dos archivos.
3. WHILE no exista `authToken` en Session_Store en una página distinta de `/` e `index.html`, THE Session_Guard SHALL redirigir a `./index.html`.
4. WHILE el rol en Session_Store no corresponda al portal de la página actual, THE Session_Guard SHALL redirigir a la página que devuelve el Role_Router para ese rol.
5. WHEN el usuario activa `a.superadmin-nav-link--danger` o `#nav-logout`, THE Session_Guard SHALL ejecutar `sessionStorage.clear()` y redirigir a `./index.html`.
6. WHEN una página autenticada se carga, THE Session_Guard SHALL inyectar el botón `#header-change-pwd-btn` en `.app-header__user` y sincronizar `#header-role` y `#header-avatar` desde Session_Store.
7. WHEN el usuario pulsa `#header-change-pwd-btn`, THE Session_Guard SHALL invocar `promptChangePassword({ token, username, voluntary: true })` del Change_Password_Modal.
8. WHEN el usuario pulsa `[data-sidebar-toggle]` o `[data-sidebar-backdrop]`, THE Session_Guard SHALL alternar la visibilidad del sidebar y actualizar `aria-expanded` del botón.

### Requirement 8: Validaciones alineadas con el backend

**User Story:** Como usuario, quiero que el formulario rechace los mismos datos que el backend, para corregir errores antes de enviar.

#### Acceptance Criteria

1. THE Validators SHALL exportar `EMAIL_PATTERN = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/` y `PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*[^a-zA-Z0-9\s]).{6,}$/`.
2. THE Validators SHALL exportar `USERNAME_MIN = 3`, `USERNAME_MAX = 50` y `PASSWORD_MIN = 6`.
3. THE Login_Controller, `<sd-user-form-modal>`, `<sd-user-directory>` and THE Change_Password_Modal SHALL importar `EMAIL_PATTERN` y `PASSWORD_PATTERN` desde Validators sin redefinirlos.
4. IF un `username` de registro o creación tiene menos de 3 o más de 50 caracteres, THEN THE Frontend SHALL mostrar un error inline en el campo y no enviar la petición.
5. IF un título de ticket tiene menos de 5 o más de 150 caracteres, THEN THE Frontend SHALL mostrar un error inline y no enviar la petición.
6. IF una descripción de ticket tiene menos de 10 o más de 2000 caracteres, THEN THE Frontend SHALL mostrar un error inline y no enviar la petición.
7. IF `category` o `priority` de un ticket están vacíos, THEN THE Frontend SHALL mostrar un error inline y no enviar la petición.
8. IF la especialidad técnica supera 100 caracteres, THEN THE Frontend SHALL mostrar un error inline y no enviar la petición.
9. THE Messages SHALL resolver etiquetas, estilos y orden para las claves de categoría (`HARDWARE`, `SOFTWARE`, `REDES`/`NETWORK`, `ACCESOS`/`ACCESS`, `OTROS`/`OTHER`) y de prioridad (`BAJA`/`LOW`, `MEDIA`/`MEDIUM`, `ALTA`/`HIGH`, `CRITICA`/`CRITICAL`) en español e inglés.

### Requirement 9: Cobertura de los 34 endpoints

**User Story:** Como responsable del producto, quiero que la UI use toda la API, para que ninguna capacidad del backend quede inaccesible.

#### Acceptance Criteria

1. THE Login_Controller SHALL consumir `POST /api/auth/register`, `POST /api/auth/login` y `GET /api/auth/me`, y THE Change_Password_Modal SHALL consumir `POST /api/auth/change-password`.
2. THE Api_Services SHALL consumir desde `user.service.js` `GET /api/user/all`, `POST /api/user/add`, `PUT /api/user/update`, `DELETE /api/user/delete/{name}`, `POST /api/user/{username}/reset-password` y `GET /api/user/{username}/permissions`.
3. THE Api_Services SHALL consumir desde `access.service.js` `POST /api/user/assignRole`, `POST /api/user/assignPermission` y `DELETE /api/user/{username}/permissions/{permission}`.
4. THE Api_Services SHALL consumir desde `role.service.js` `GET /api/roles`, `POST /api/roles`, `PUT /api/roles/{role}/permissions/{permission}` y `DELETE /api/roles/{role}/permissions/{permission}`.
5. THE Api_Services SHALL consumir desde `permission.service.js` `GET /api/permissions` y `POST /api/permissions`.
6. IF `GET /api/permissions` responde `403`, THEN THE Api_Services SHALL invocar `GET /api/user/permissions` y normalizar la respuesta a objetos `{ name }`.
7. THE Api_Services SHALL consumir desde `ticket.service.js` `POST /api/tickets`, `GET /api/tickets` (filtros opcionales `status`, `priority`, `category` con `URLSearchParams`), `GET /api/tickets/{id}`, `PUT /api/tickets/{id}`, `PUT /api/tickets/{ticketId}/assign`, `PUT /api/tickets/{ticketId}/reassign`, `POST /api/tickets/{ticketId}/transitions`, `GET` y `POST /api/tickets/{ticketId}/comments`, `GET /api/tickets/{ticketId}/history` y `GET /api/dashboard/stats`.
8. THE Api_Services SHALL consumir desde `technician.service.js` `GET /api/technicians`, `GET /api/technicians/available` y `PATCH /api/technicians/{username}`.
9. WHEN `listTechnicians()` se ejecuta, THE Api_Services SHALL combinar los usuarios con rol `TECHNICIAN` de `GET /api/user/all` con los perfiles de `GET /api/technicians` por `username`.
10. THE Api_Services SHALL invocar Backend_API solo a través de `apiRequest()` del Http_Client.

### Requirement 10: Login y registro público

**User Story:** Como visitante, quiero iniciar sesión o registrarme desde la portada, para acceder a mi portal.

#### Acceptance Criteria

1. WHEN el formulario `#login-form` se envía con un identificador que contiene `@`, THE Login_Controller SHALL enviar `{ email, identifier, password }` a `POST /api/auth/login`.
2. WHEN el formulario `#login-form` se envía con un identificador sin `@`, THE Login_Controller SHALL enviar `{ username, identifier, password }` preservando mayúsculas.
3. IF el identificador o la contraseña están vacíos, THEN THE Login_Controller SHALL mostrar un error inline y no enviar la petición.
4. WHEN el login responde `200`, THE Login_Controller SHALL consultar `GET /api/auth/me` con el token recibido y guardar `authToken`, `userRole`, `username` (canónico) y `currentUser` en Session_Store.
5. WHEN el login responde con `mustChangePassword === true`, THE Login_Controller SHALL invocar `promptChangePassword({ token, username, currentPassword, voluntary: false })` con el `username` canónico antes de redirigir.
6. WHEN la sesión queda establecida y no hay cambio de clave pendiente, THE Login_Controller SHALL redirigir a la página que devuelve el Role_Router.
7. IF el login responde `400` o `401`, THEN THE Login_Controller SHALL mostrar el mensaje en una zona `role="alert"` sin usar modo offline, usuarios demo ni credenciales embebidas.
8. WHEN el usuario abre `#register-dialog`, THE Login_Controller SHALL validar `username` (3–50), `EMAIL_PATTERN`, `PASSWORD_PATTERN` y la igualdad de `#reg-confirm-password` con `#reg-password` antes de llamar `POST /api/auth/register`.
9. WHEN el registro responde `201`, THE Login_Controller SHALL cerrar `#register-dialog` y escribir el `username` creado en `#username`.
10. IF el registro responde `400` o `409`, THEN THE Login_Controller SHALL mostrar el error dentro de `#register-dialog` sin cerrarlo.

### Requirement 11: Cambio de contraseña obligatorio y voluntario

**User Story:** Como usuario creado por un administrador, quiero cambiar mi clave temporal en el primer ingreso, para proteger mi cuenta.

#### Acceptance Criteria

1. THE Change_Password_Modal SHALL exponer `async promptChangePassword({ token, username, currentPassword = "", voluntary = false })` que devuelve `Promise<boolean>`.
2. WHILE `voluntary` es `false`, THE Change_Password_Modal SHALL impedir el cierre de `#change-pwd-dialog` con `Escape` y con clic en el backdrop.
3. WHEN el usuario cancela con `voluntary` igual a `false`, THE Change_Password_Modal SHALL ejecutar `sessionStorage.clear()`, recargar `index.html` y resolver la `Promise` con `false`.
4. IF la nueva clave no cumple `PASSWORD_PATTERN`, es igual a la clave actual o no coincide con su confirmación, THEN THE Change_Password_Modal SHALL mostrar el error inline y no enviar la petición.
5. WHEN `POST /api/auth/change-password` responde `200`, THE Change_Password_Modal SHALL cerrar el diálogo y resolver la `Promise` con `true`.
6. IF `POST /api/auth/change-password` responde `400`, THEN THE Change_Password_Modal SHALL mostrar el mensaje inline con `role="alert"` y mantener el diálogo abierto.
7. WHILE una petición de cambio de clave está en curso, THE Change_Password_Modal SHALL deshabilitar los botones e impedir el cierre con `Escape`.

### Requirement 12: Alta y listado de usuarios

**User Story:** Como administrador, quiero ver usuarios y crear nuevos con rol y permisos, para incorporar personal.

#### Acceptance Criteria

1. WHEN `<sd-user-list>` se monta, THE Web_Component SHALL cargar `listUsers()` y `listRoles()` y mostrar cada usuario mapeado con `toUserViews` con badge de rol y un `<details>` de permisos.
2. WHEN el usuario pulsa el botón de alta en `<sd-user-list>`, THE Web_Component SHALL emitir `user-add-requested` con `{ bubbles: true, composed: true }`.
3. THE Web_Component `<sd-user-list>` SHALL exponer los métodos públicos `reload()` y `notify(message)`.
4. WHEN `pages/new-user.js` recibe `user-add-requested`, THE Frontend SHALL invocar `open()` de `<sd-user-form-modal>`.
5. WHEN `<sd-user-form-modal>` abre `dialog.modal`, THE Web_Component SHALL cargar los roles de `listAssignableRoles()` (sin `ADMIN`) y el catálogo de permisos.
6. WHEN el administrador selecciona un rol en `dialog.modal`, THE Web_Component SHALL ocultar los permisos ya heredados por ese rol.
7. WHEN `dialog.modal` se envía con datos válidos, THE Web_Component SHALL llamar `createUser()` con `mustChangePassword: true` por defecto y emitir `user-created` con `{ bubbles: true, composed: true }`.
8. WHEN `pages/new-user.js` recibe `user-created`, THE Frontend SHALL invocar `reload()` y `notify(message)` de `<sd-user-list>`.
9. WHILE `dialog.modal` está enviando, THE Web_Component SHALL impedir el cierre con `Escape`.
10. IF `createUser()` responde `400`, `403` o `409`, THEN THE Web_Component SHALL mostrar el error inline por campo o general dentro de `dialog.modal`.

### Requirement 13: Directorio de usuarios

**User Story:** Como administrador, quiero editar, restablecer la clave y eliminar usuarios finales, para mantener el directorio al día.

#### Acceptance Criteria

1. WHEN `<sd-user-directory>` se monta, THE Web_Component SHALL listar los usuarios cuyo rol no es `ADMIN` ni `TECHNICIAN` con los botones Editar, Restablecer clave y Eliminar.
2. WHEN el administrador confirma la eliminación en `#confirm-dialog`, THE Web_Component SHALL llamar `deleteUser(name)` y retirar el usuario de la lista.
3. IF `deleteUser(name)` responde `404` o `409`, THEN THE Web_Component SHALL mostrar el mensaje inline dentro de `#confirm-dialog` sin cerrarlo.
4. WHEN se abre `#edit-dialog`, THE Web_Component SHALL cargar `GET /api/user/{username}/permissions` y mostrar `effectivePermissions` como chips.
5. WHEN `#edit-dialog` se envía, THE Web_Component SHALL llamar `updateUser()` con `email`, `role` (sin ofrecer `ADMIN`), `password` solo si se escribió, `locked` y `disabled`.
6. WHEN `#reset-dialog` se envía, THE Web_Component SHALL llamar `resetUserPassword()` con la clave temporal opcional (por defecto `Temporal123!`) y mostrar el `temporaryPassword` devuelto.
7. WHEN el usuario hace clic sobre el backdrop de `#confirm-dialog`, `#edit-dialog` o `#reset-dialog` sin envío en curso, THE Web_Component SHALL cerrar ese diálogo.

### Requirement 14: Asignación de roles, permisos y catálogo

**User Story:** Como administrador, quiero asignar el rol y permisos individuales y gestionar el catálogo, para ajustar el acceso con precisión.

#### Acceptance Criteria

1. WHEN `<sd-role-assignment>` se monta, THE Web_Component SHALL cargar usuarios, roles y permisos y mostrar el rol único y los permisos individuales del usuario seleccionado.
2. WHEN el administrador guarda cambios, THE Web_Component SHALL calcular `diffAccess(original, edited)` con `utils/access-diff.js` y aplicar solo las diferencias con `applyAccessChanges()`.
3. WHILE el usuario seleccionado tiene rol `ADMIN`, THE Web_Component SHALL deshabilitar el cambio de rol según `isProtectedRole("ADMIN")`.
4. WHEN el administrador cambia de usuario con cambios sin guardar, THE Web_Component SHALL abrir `dialog.confirm` con los botones Descartar y Seguir editando (con `autofocus`).
5. WHEN `dialog.confirm` se cierra con `Escape`, THE Web_Component SHALL limpiar `#pendingUsername` y mantener el usuario actual.
6. WHEN el administrador crea un rol o un permiso desde el panel de catálogo, THE Web_Component SHALL llamar `createRole()` o `createPermission()` y refrescar el catálogo.
7. WHEN el administrador alterna un permiso de un rol en el panel de catálogo, THE Web_Component SHALL llamar `addPermissionToRole()` o `removePermissionFromRole()` y reflejar el resultado en vivo.
8. IF una operación de catálogo responde `403` o `409`, THEN THE Web_Component SHALL revertir el checkbox y mostrar el mensaje inline.

### Requirement 15: Directorio de técnicos

**User Story:** Como administrador, quiero ver la carga y disponibilidad de cada técnico y editar su perfil, para planificar la atención.

#### Acceptance Criteria

1. WHEN `<sd-technician-directory>` se monta, THE Web_Component SHALL mostrar cada técnico de `listTechnicians()` con carga activa, estado (`AVAILABLE`, `BUSY`, `ON_LEAVE`, `OFFLINE`) y especialidad.
2. WHEN `#tech-edit-dialog` se envía, THE Web_Component SHALL llamar `updateTechnicianProfile(username, { availabilityStatus, specialty })` con `specialty` limitado por `maxlength="100"`.
3. WHEN el administrador confirma en `#confirm-dialog`, THE Web_Component SHALL llamar `deleteTechnician(name)` a través de `DELETE /api/user/delete/{name}`.
4. IF la eliminación responde `409`, THEN THE Web_Component SHALL mostrar inline dentro de `#confirm-dialog` que el técnico tiene historial operativo.
5. WHEN el usuario hace clic sobre el backdrop de `#confirm-dialog` o `#tech-edit-dialog` sin envío en curso, THE Web_Component SHALL cerrar ese diálogo.

### Requirement 16: Asignación y monitoreo de tickets

**User Story:** Como administrador, quiero asignar tickets al técnico con menor carga y monitorear todos los tickets, para equilibrar el trabajo.

#### Acceptance Criteria

1. WHEN `<sd-ticket-assign>` se monta, THE Web_Component SHALL listar los tickets `OPEN` con la etiqueta `[Sin asignar]` y los `ASSIGNED` con la etiqueta `[Asignado a <técnico>]`.
2. THE Web_Component `<sd-ticket-assign>` SHALL ordenar los técnicos mostrando primero los de `listAvailableTechnicians()` por `activeTicketsCount` ascendente y después el resto.
3. WHEN el administrador asigna un ticket `OPEN`, THE Web_Component SHALL llamar `assignTicket(ticketId, technicianUsername)`.
4. WHEN el administrador asigna un ticket `ASSIGNED`, THE Web_Component SHALL llamar `reassignTicket(ticketId, technicianUsername, justification)` exigiendo una justificación de 1 a 300 caracteres.
5. IF `assignTicket()` responde `400` porque el ticket ya pasó a `ASSIGNED`, THEN THE Web_Component SHALL recargar el ticket y reintentar una sola vez con `reassignTicket()`.
6. WHEN `<sd-ticket-list>` se monta, THE Web_Component SHALL mostrar una tabla con las columnas ID, Solicitante, Asunto / Categoría, Técnico Asignado y Estado con las insignias `--open`, `--assigned`, `--in-progress`, `--resolved` y `--closed`.

### Requirement 17: Portal técnico

**User Story:** Como técnico, quiero ver mis métricas y atender mis tickets desde una sola página, para trabajar sin cambiar de vista.

#### Acceptance Criteria

1. WHEN el hash de `technician.html` cambia a `#overview`, `#assigned-tickets`, `#resolved-tickets` o `#general-queue`, THE Technician_Portal SHALL mostrar solo la vista correspondiente y marcar su enlace como activo.
2. WHEN el hash es `#resolved-tickets`, THE Technician_Portal SHALL activar el filtro `RESOLVED` en `<sd-assigned-tickets>`; WHEN el hash es `#assigned-tickets`, THE Technician_Portal SHALL activar el filtro `ALL`.
3. WHEN `<sd-technician-dashboard>` se monta, THE Web_Component SHALL mostrar KPIs de `GET /api/dashboard/stats`, la curva SVG anual "Rendimiento Técnico" con tooltip y una cola ordenada por prioridad (`CRITICA`/`CRITICAL`, `ALTA`/`HIGH`, `MEDIA`/`MEDIUM`, `BAJA`/`LOW`).
4. WHEN `<sd-assigned-tickets>` se monta, THE Web_Component SHALL mostrar las pestañas `ALL`, `ASSIGNED`, `IN_PROGRESS` y `RESOLVED` con `aria-selected` y el buscador `#search-input`.
5. WHEN el técnico abre un ticket, THE Web_Component SHALL mostrar `#ticket-modal` con detalle, comentarios `PUBLIC` e `INTERNAL` e historial cronológico.
6. WHILE el ticket de `#ticket-modal` está `ASSIGNED`, THE Web_Component SHALL ofrecer solo la acción `START_PROGRESS`; WHILE está `IN_PROGRESS`, solo la acción `RESOLVE`.
7. WHEN una entrada de historial tiene `previousStatus == null`, THE Web_Component SHALL mostrar `Inicio` como estado previo.

### Requirement 18: Portal de usuario

**User Story:** Como solicitante, quiero crear tickets, seguir su estado y confirmar su cierre, para resolver mis incidencias.

#### Acceptance Criteria

1. WHEN `<sd-user-dashboard>` se monta, THE Web_Component SHALL mostrar KPIs, la curva SVG anual "Flujo de Mis Solicitudes" con tooltip y la lista de solicitudes recientes.
2. THE Web_Component `<sd-user-portal>` SHALL observar el atributo `mode` y renderizar el formulario de creación con `create-ticket` o la lista propia con `my-tickets`.
3. WHILE `mode` es `create-ticket`, THE Web_Component SHALL mostrar contadores en vivo `N / 150` y `N / 2000` para título y descripción.
4. WHEN `createTicket()` responde `201`, THE Web_Component SHALL mostrar un estado de éxito con un botón para crear otro ticket.
5. WHILE `mode` es `my-tickets`, THE Web_Component SHALL mostrar las pestañas `ALL`, `OPEN`, `IN_PROGRESS`, `RESOLVED` y `CLOSED`, el buscador `#mt-search` y el modal `#mt-modal`.
6. WHILE el ticket de `#mt-modal` está `OPEN` y sin técnico, THE Web_Component SHALL permitir la edición inline enviando a `updateTicket()` las claves `NETWORK`, `ACCESS`, `OTHER`, `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` mapeadas desde `REDES`, `ACCESOS`, `OTROS`, `BAJA`, `MEDIA`, `ALTA`, `CRITICA`.
7. WHILE el ticket de `#mt-modal` está `RESOLVED`, THE Web_Component SHALL mostrar el botón `CONFIRM_CLOSE`.
8. WHILE `#mt-modal` muestra comentarios, THE Web_Component SHALL ocultar cualquier comentario con `visibility = INTERNAL`.
9. IF `updateTicket()` responde `409`, THEN THE Web_Component SHALL mostrar inline que el ticket ya fue asignado y recargar su detalle.

### Requirement 19: Dashboard administrativo

**User Story:** Como administrador, quiero ver los KPIs globales y la tendencia anual de incidencias, para medir la operación.

#### Acceptance Criteria

1. WHEN `superadmin.html` se carga, THE Revenue_Chart SHALL clonar `<template id="revenue-chart-template">` y mostrar los KPIs Abiertos, En Proceso / Asignados, Resueltos / Cerrados y Tasa de Resolución desde `GET /api/dashboard/stats`.
2. THE Revenue_Chart SHALL agrupar por mes los tickets reales de `GET /api/tickets` cuyo `createdAt` pertenece al año actual, con etiquetas de `Ene <año>` a `Dic <año>`.
3. THE Revenue_Chart, `<sd-technician-dashboard>` and `<sd-user-dashboard>` SHALL no usar datos simulados ni aleatorios en sus gráficas.
4. WHEN el puntero o el foco de teclado se sitúa sobre un punto de la curva, THE Revenue_Chart SHALL mostrar `[data-chart-tooltip]` con el mes y el conteo.
5. IF no hay tickets en el año actual, THEN THE Revenue_Chart SHALL mostrar el estado `empty` con un mensaje en español.

### Requirement 20: Estándar de Web Components

**User Story:** Como desarrollador, quiero que todos los componentes sigan el mismo patrón, para mantenerlos y auditarlos con facilidad.

#### Acceptance Criteria

1. THE Web_Component SHALL heredar de `HTMLElement` y llamar `this.attachShadow({ mode: "open" })` una sola vez.
2. THE Web_Component SHALL guardar estado, referencias DOM y contadores `#requestId`/`#loadId` en campos privados `#`.
3. WHEN una respuesta llega con un `#requestId` distinto del vigente, THE Web_Component SHALL descartarla sin renderizar.
4. THE Web_Component SHALL esperar `attachStyles(this.#root, "<componente>.css")` antes del primer render.
5. WHEN el Web_Component se desconecta, THE Web_Component SHALL limpiar sus temporizadores con `clearTimeout` en `disconnectedCallback()`.
6. THE Web_Component SHALL presentar los cuatro Visual_State con `aria-busy` en `loading`, `role="status"` en `empty` y `role="alert"` con botón Reintentar en `error`.
7. THE Web_Component SHALL usar `scope="col"`/`scope="row"` en tablas, `aria-label` en botones de icono, `aria-selected` en pestañas y soporte de `Enter`, `Space` y `Escape`.
8. THE Web_Component SHALL registrarse con `if (!customElements.get("sd-...")) customElements.define("sd-...", Clase)`.
9. THE Web_Component SHALL interpolar en `innerHTML` solo valores pasados por `escapeHtml()`, incluidos `err.message`, títulos, descripciones, nombres de usuario, comentarios, historial y atributos.

### Requirement 21: Modales seguros

**User Story:** Como usuario, quiero diálogos consistentes y accesibles, para confirmar acciones sin ventanas nativas del navegador.

#### Acceptance Criteria

1. THE Frontend SHALL implementar los 11 Modal del glosario con `<dialog>` nativo y `aria-labelledby`.
2. WHEN el Frontend abre un Modal, THE Frontend SHALL ejecutar `if (!dialog.open) dialog.showModal()` y mover el foco al primer control o al control con `autofocus`.
3. WHEN el usuario hace clic sobre el backdrop de un Modal no obligatorio sin envío en curso, THE Frontend SHALL ejecutar `dialog.close()`.
4. WHILE un Modal tiene un envío en curso, THE Frontend SHALL cancelar el evento `cancel` con `preventDefault()`.
5. THE Frontend SHALL no contener llamadas a `alert(`, `confirm(` ni `prompt(`.
6. IF una operación iniciada desde un Modal falla, THEN THE Frontend SHALL mostrar el error dentro del propio Modal en un elemento con `role="alert"`.

### Requirement 22: Documentación de servido estático

**User Story:** Como nuevo integrante del equipo, quiero instrucciones claras para levantar el frontend, para probarlo en minutos.

#### Acceptance Criteria

1. THE Frontend SHALL documentar en `README.md` las opciones `npx serve frontend -l 5500`, `python -m http.server 5500` (dentro de `frontend/`) y Live Server.
2. THE Frontend SHALL incluir en `README.md` una advertencia explícita de no abrir los HTML con `file://`.
3. THE Frontend SHALL incluir en `README.md` una tabla de las 12 páginas con los roles que acceden y una tabla de los 11 Modal.
4. THE Frontend SHALL incluir en `README.md` el resumen de Kiro Powers (steering, specs, hooks, skills y MCP) conservando cualquier contenido previo.

### Requirement 23: Auditoría final y control de versiones

**User Story:** Como líder técnico, quiero cerrar con una auditoría limpia y un historial de commits por hito, para entregar con trazabilidad.

#### Acceptance Criteria

1. WHEN se ejecuta el Audit_Loop, THE Frontend SHALL obtener 0 errores de `node --check` sobre cada `.js` de `frontend/Scripts/`.
2. WHEN se ejecuta el Audit_Loop, THE Frontend SHALL obtener 0 rutas rotas o con diferencias de mayúsculas en HTML, imports, `@import` y `attachStyles()`.
3. WHEN se ejecuta el Audit_Loop, THE Frontend SHALL obtener 0 interpolaciones en `innerHTML` sin `escapeHtml()` y 0 llamadas `.showModal()` sin guarda `.open`.
4. WHEN se ejecuta el Audit_Loop, THE Frontend SHALL confirmar que los 34 endpoints lógicos aparecen en `frontend/Scripts/`.
5. WHEN se ejecuta el Audit_Loop, THE Frontend SHALL confirmar 0 nombres o prefijos ajenos a Service Desk en `frontend/`, `README.md` y `.kiro/`.
6. WHEN se ejecuta el Audit_Loop, THE Frontend SHALL marcar con `[x]` en `.kiro/specs/**/tasks.md` solo las tareas implementadas y verificadas.
7. IF una pasada del Audit_Loop produce ediciones, THEN THE Frontend SHALL repetir el Audit_Loop completo hasta una pasada sin ediciones.
8. WHEN un hito termina y se verifica, THE Frontend SHALL crear un commit Conventional Commits en inglés con el mensaje definido para ese hito tras revisar `git status` y `git diff --staged`.
9. IF el área de staging contiene `.env`, secretos, `*.log`, temporales de IDE o carpetas generadas, THEN THE Frontend SHALL retirarlos del staging antes del commit.
10. THE Frontend SHALL no ejecutar `git push` sin una solicitud explícita del usuario.
