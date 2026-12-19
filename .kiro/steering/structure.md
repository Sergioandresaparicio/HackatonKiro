---
inclusion: always
---

# Service Desk — Estructura del repositorio

```text
/
├── README.md
├── .kiro/                      # steering, specs, hooks, settings/mcp.json, skills (versionado)
├── backend/                    # Spring Boot 4.1.1 — paquete raíz com.servicedesk.api
│   ├── build.gradle, settings.gradle, gradlew, gradlew.bat, gradle/wrapper/
│   └── src/
│       ├── main/java/com/servicedesk/api/
│       │   ├── ServiceDeskApplication.java
│       │   ├── domain/
│       │   │   ├── dto/            # DTOs de usuarios, auth y catálogo RBAC
│       │   │   ├── repository/     # puertos (interfaces) del dominio
│       │   │   └── service/        # casos de uso de usuarios, auth, catálogo, bootstrap
│       │   ├── persistance/
│       │   │   ├── crud/           # interfaces Spring Data JPA
│       │   │   ├── entity/         # UserEntity, RoleEntity, PermissionEntity, ...
│       │   │   ├── mapper/         # MapStruct (UserMapper, UserRoleMapper)
│       │   │   └── repository/     # adaptadores que implementan los puertos
│       │   ├── modules/
│       │   │   ├── assignment/     # controller, dto, entity, enums, mapper, repository, service
│       │   │   ├── comment/        # controller, dto, entity, enums, mapper, repository, service
│       │   │   ├── dashboard/      # controller, dto, entity, enums, mapper, model, repository, service
│       │   │   ├── lifecycle/      # config, controller, dto, entity, enums, mapper, repository, service
│       │   │   ├── statushistory/  # controller, dto, entity, enums, mapper, repository, service
│       │   │   ├── technician/     # controller, dto, entity, enums, mapper, repository, service
│       │   │   └── ticket/         # controller, dto, entity, enums, mapper, repository, service
│       │   └── web/
│       │       ├── config/         # SecurityConfig, JwtFilter, JwtUtil, CorsConfig, OpenApiConfig, ...
│       │       └── controller/     # AuthController, UserController, SecurityCatalogController
│       ├── main/resources/         # application*.properties, banner.txt, db/postgresql/*.sql
│       └── test/resources/         # application-test.properties (ServiceDeskApplicationTests y JwtUtilTests aún no están en el repositorio)
└── frontend/
    ├── index.html, superadmin.html, newuser.html, userlist.html, roleselector.html,
    │   techguys.html, assignation.html, ticketlist.html, technician.html,
    │   user.html, create-ticket.html, my-tickets.html          # 12 páginas
    ├── Assets/
    │   ├── favicon.svg
    │   ├── Icons/          # iconos SVG propios de Service Desk
    │   └── Static/         # Logo1.svg (móvil), Logo2.svg (desktop), logo-brand.png
    ├── Scripts/
    │   ├── config/         # api.config.js, http-client.js
    │   ├── constants/      # messages.*.es.js
    │   ├── mappers/        # *-view.mapper.js
    │   ├── modules/        # sidebar-toggle.js, technician-nav.js, login-form.js, ...
    │   ├── pages/          # scripts de entrada por página
    │   ├── services/       # *.service.js (un servicio por recurso REST)
    │   ├── utils/          # shadow-styles.js (attachStyles + escapeHtml), access-diff.js, user-page.utils.js
    │   ├── validators/     # new-user.validator.js
    │   ├── components/     # Web Components sd-* con Shadow DOM
    │   └── main.js         # entrada de index.html
    └── stylesheet/
        ├── tokens.css, base.css, main.css
        ├── components/     # una hoja por componente + shadow-theme.css
        └── layouts/        # login.css, superadmin.css, user.css
```

## Regla case-sensitive obligatoria

Todas las rutas de `<script>`, `<link>`, `<img>`, `import` JS y `attachStyles()` deben coincidir
**exactamente** (mayúsculas/minúsculas) con el sistema de archivos. Prefijos válidos:
`./Scripts/...`, `./Assets/Icons/...`, `./Assets/Static/...`, `./Assets/favicon.svg`,
`./stylesheet/...`. Un servidor Linux o GitHub Pages rompe cualquier discrepancia aunque Windows
la tolere.

## Convenciones de nombres

- Archivos JS y CSS en `kebab-case`; servicios `*.service.js`, validadores `*.validator.js`,
  mapeadores `*-view.mapper.js` o `*.mapper.js`.
- Custom elements con prefijo `sd-` (`sd-ticket-list`, `sd-user-portal`, ...).
- Clases Java en `PascalCase`; paquetes en minúsculas. El paquete `persistance` conserva esa
  grafía por convención del proyecto.

## Estructura Detallada del Frontend Estático

Inventario cerrado del sitio estático: **12 páginas HTML**, **18 assets**, **23 hojas CSS** y
**42 módulos JS**. No existen `utils/escape-html.js` ni `validators/password.validator.js`:
`escapeHtml()` se exporta desde `utils/shadow-styles.js` y los patrones de validación viven solo
en `validators/new-user.validator.js`.

```text
frontend/
├── index.html                  # login + modal de registro público (#register-dialog)
├── superadmin.html             # panel ADMIN: métricas y RevenueChart
├── newuser.html                # alta de usuarios (<sd-user-list> + <sd-user-form-modal>)
├── userlist.html               # directorio de usuarios: editar, restablecer clave, eliminar
├── roleselector.html           # asignación de rol y permisos (<sd-role-assignment>)
├── techguys.html               # directorio de técnicos (<sd-technician-directory>)
├── assignation.html            # asignación/reasignación de tickets (<sd-ticket-assign>)
├── ticketlist.html             # listado global de tickets (<sd-ticket-list>)
├── technician.html             # portal TECHNICIAN: dashboard + tickets asignados (hash routing)
├── user.html                   # portal USER: resumen (<sd-user-dashboard>)
├── create-ticket.html          # portal USER: crear ticket (<sd-user-portal mode="create">)
├── my-tickets.html             # portal USER: mis tickets (<sd-user-portal mode="list">)
│
├── Assets/                     # 18 archivos
│   ├── favicon.svg             # favicon del sitio
│   ├── Static/
│   │   ├── Logo1.svg           # logo móvil
│   │   ├── Logo2.svg           # logo desktop
│   │   └── logo-brand.png      # raster de marca (generado localmente con Node + zlib)
│   └── Icons/                  # 14 iconos SVG propios
│       ├── assign-user-plus.svg  # acción asignar técnico
│       ├── assign.svg            # menú asignación
│       ├── calendar.svg          # fechas
│       ├── dashboard.svg         # menú panel
│       ├── icon-visibility.svg   # mostrar/ocultar contraseña
│       ├── logout.svg            # cerrar sesión
│       ├── menu.svg              # toggle del sidebar
│       ├── newuser.svg           # menú alta de usuario
│       ├── search.svg            # buscadores
│       ├── shieldlock.svg        # roles y permisos
│       ├── technician.svg        # menú técnicos
│       ├── user-logo.svg         # avatar de cabecera
│       ├── user.svg              # usuario individual
│       └── users.svg             # directorio de usuarios
│
├── stylesheet/                 # 23 hojas CSS
│   ├── tokens.css              # custom properties --sd-* (paleta, tipografía, espaciado)
│   ├── base.css                # reset y estilos de elementos
│   ├── main.css                # @import ordenados de tokens, base, componentes y layouts
│   ├── components/             # 17 hojas
│   │   ├── app-header.css             # cabecera y sidebar
│   │   ├── assigned-tickets.css       # sd-assigned-tickets
│   │   ├── button.css                 # botones
│   │   ├── card.css                   # tarjetas
│   │   ├── change-password-modal.css  # sd-change-password-modal
│   │   ├── field.css                  # campos de formulario y errores inline
│   │   ├── revenue-chart.css          # RevenueChart (light DOM)
│   │   ├── role-assignment.css        # sd-role-assignment
│   │   ├── role-dashboard.css         # sd-technician-dashboard y sd-user-dashboard
│   │   ├── shadow-theme.css           # tema común inyectado en cada Shadow DOM
│   │   ├── technician-directory.css   # sd-technician-directory
│   │   ├── ticket-assign.css          # sd-ticket-assign
│   │   ├── ticket-list.css            # sd-ticket-list
│   │   ├── user-directory.css         # sd-user-directory
│   │   ├── user-form-modal.css        # sd-user-form-modal
│   │   ├── user-list.css              # sd-user-list
│   │   └── user-portal.css            # sd-user-portal
│   └── layouts/                # 3 hojas
│       ├── login.css           # index.html
│       ├── superadmin.css      # páginas del portal ADMIN
│       └── user.css            # portales USER y TECHNICIAN
│
└── Scripts/                    # 42 módulos JS
    ├── main.js                 # entrada de index.html: login, registro, primer ingreso, redirección
    ├── config/
    │   ├── api.config.js       # API_BASE_URL (http://localhost:8051), SESSION_KEYS
    │   └── http-client.js      # apiRequest(), ApiError, extractMessage(); 401 → logout
    ├── constants/
    │   ├── messages.es.js              # MESSAGES agregado y errores por estado HTTP
    │   ├── messages.access.es.js       # textos de roles y permisos
    │   ├── messages.technicians.es.js  # textos de técnicos
    │   ├── messages.tickets.es.js      # etiquetas ES/EN de categoría, prioridad y estado
    │   ├── messages.user.es.js         # textos del portal USER
    │   └── messages.users.es.js        # textos de administración de usuarios
    ├── mappers/
    │   └── user-view.mapper.js # toUserView(), toUserViews()
    ├── modules/
    │   ├── login-form.js           # readLoginPayload() (rama "@" → email)
    │   ├── password-toggle.js      # bindPasswordToggles()
    │   ├── sidebar-toggle.js       # homeForRole(), enforceSessionGuard(), sidebar y logout
    │   ├── superadmin-dashboard.js # monta RevenueChart en superadmin.html
    │   └── technician-nav.js       # enrutado por hash del portal TECHNICIAN
    ├── pages/
    │   ├── create-ticket.js    # entrada de create-ticket.html
    │   ├── my-tickets.js       # entrada de my-tickets.html
    │   ├── new-user.js         # entrada de newuser.html (une lista y modal de alta)
    │   └── user-overview.js    # entrada de user.html
    ├── services/
    │   ├── access.service.js       # assignRole, assignPermission, removePermission, applyAccessChanges
    │   ├── permission.service.js   # listPermissions (fallback 403), createPermission
    │   ├── role.service.js         # catálogo de roles y permisos por rol
    │   ├── technician.service.js   # técnicos: listado, disponibles, perfil, baja
    │   ├── ticket.service.js       # tickets, asignación, transiciones, comentarios, historial, métricas
    │   └── user.service.js         # CRUD de usuarios, reset de clave, permisos
    ├── utils/
    │   ├── access-diff.js      # diffAccess(original, edited)
    │   ├── shadow-styles.js    # attachStyles(root, css) + escapeHtml(value)
    │   └── user-page.utils.js  # syncSessionHeader(), bindLogout(), initUserPage()
    ├── validators/
    │   └── new-user.validator.js # EMAIL_PATTERN, PASSWORD_PATTERN, validateNewUser(), validatePassword()
    └── components/             # 13 módulos
        ├── assigned-tickets.js      # <sd-assigned-tickets> + #ticket-modal
        ├── change-password-modal.js # <sd-change-password-modal>
        ├── revenue-chart.js         # clase RevenueChart (light DOM, 12 meses)
        ├── role-assignment.js       # <sd-role-assignment>
        ├── technician-dashboard.js  # <sd-technician-dashboard>
        ├── technician-directory.js  # <sd-technician-directory>
        ├── ticket-assign.js         # <sd-ticket-assign>
        ├── ticket-list.js           # <sd-ticket-list scope="...">
        ├── user-dashboard.js        # <sd-user-dashboard>
        ├── user-directory.js        # <sd-user-directory>
        ├── user-form-modal.js       # <sd-user-form-modal>
        ├── user-list.js             # <sd-user-list>
        └── user-portal.js           # <sd-user-portal mode="...">

tests/                          # raíz del repositorio, fuera de frontend/
└── frontend/                   # pruebas de propiedades opcionales con node:test (*.test.mjs)
```

### Regla estricta case-sensitive

Cada `<script src>`, `<link href>`, `<img src>`, `import` relativo, `@import` de CSS y argumento de
`attachStyles()` debe coincidir **exactamente** (mayúsculas y minúsculas) con el nombre en disco:
`./Scripts/...`, `./Assets/Icons/...`, `./Assets/Static/...`, `./Assets/favicon.svg` y
`./stylesheet/...`. El argumento de `attachStyles()` es el nombre del archivo dentro de
`stylesheet/components/` (por ejemplo `"user-list.css"`). Windows tolera discrepancias; un servidor
Linux o GitHub Pages devuelve `404`.

### Nombres

- Custom Elements con prefijo `sd-*`: `<sd-user-list>`, `<sd-ticket-assign>`, `<sd-user-portal>`, ...
- Tokens CSS con prefijo `--sd-*`: los globales se definen solo en `stylesheet/tokens.css`; las variables
  privadas de un componente (por ejemplo `--sd-kpi-accent` en `card.css` o `--sd-badge-color` en
  `shadow-theme.css`) también usan `--sd-*` y se declaran en la hoja de ese componente.
- Las pruebas `node:test` viven en `tests/frontend/` y se ejecutan con `node --test "tests/frontend/**/*.test.mjs"`;
  nunca dentro de `frontend/`.
