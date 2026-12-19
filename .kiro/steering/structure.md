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
│       └── test/java/com/servicedesk/api/  # ServiceDeskApplicationTests, JwtUtilTests
└── frontend/
    ├── index.html, superadmin.html, newuser.html, userlist.html, roleselector.html,
    │   techguys.html, assignation.html, ticketlist.html, technician.html,
    │   user.html, create-ticket.html, my-tickets.html          # 12 páginas
    ├── Assets/
    │   ├── favicon.svg
    │   ├── Icons/          # iconos SVG propios de Service Desk
    │   └── Static/         # Logo1.svg (móvil), Logo2.svg (desktop)
    ├── Scripts/
    │   ├── config/         # api.config.js, http-client.js
    │   ├── constants/      # messages.*.es.js
    │   ├── mappers/        # *-view.mapper.js
    │   ├── modules/        # sidebar-toggle.js, technician-nav.js, login-form.js, ...
    │   ├── pages/          # scripts de entrada por página
    │   ├── services/       # *.service.js (un servicio por recurso REST)
    │   ├── utils/          # shadow-styles.js, escape-html.js, user-page.utils.js, ...
    │   ├── validators/     # new-user.validator.js, password.validator.js, ...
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
