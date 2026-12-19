# HackatonKiro — Service Desk

**Service Desk** es la plataforma web de mesa de ayuda de la organización: recepción,
priorización, asignación, seguimiento y resolución de incidencias (tickets), con administración
granular de usuarios, roles y permisos (RBAC).

- **Backend:** Spring Boot 4.1.1 sobre Java 21, API REST con JWT en `http://localhost:8051`.
- **Frontend:** sitio estático *zero-build* (HTML5, CSS3, ES Modules y Web Components `sd-*`
  con Shadow DOM) servido en `http://localhost:5500`.

## Estructura del repositorio

```text
/
├── README.md
├── .kiro/            # steering, specs, hooks, skills y settings/mcp.json
├── backend/          # Spring Boot 4.1.1 — paquete raíz com.servicedesk.api
├── frontend/         # sitio estático: 12 páginas HTML, Assets/, Scripts/, stylesheet/
└── tests/frontend/   # pruebas node:test (*.test.mjs), fuera de frontend/
```

## Backend

### Requisitos

- Java 21 (el toolchain de Gradle lo exige).
- PostgreSQL 14+ en `localhost:5432` con la base de datos `servicedesk` (perfil `dev`, activo
  por defecto). Las pruebas usan H2 en memoria (perfil `test`) y no necesitan PostgreSQL.

### Ejecutar

```bash
cd backend
./gradlew bootRun        # Linux / macOS / Git Bash
.\gradlew.bat bootRun    # Windows (PowerShell o cmd)
```

La API queda en `http://localhost:8051` y Swagger UI en
`http://localhost:8051/swagger-ui.html` (OpenAPI en `/v3/api-docs`).

### Pruebas

```bash
cd backend
./gradlew clean test     # o .\gradlew.bat clean test
```

La compilación usa `-Xlint:all` y debe terminar con 0 warnings.

### Configuración por variables de entorno (perfil `dev`)

[`application-dev.properties`](backend/src/main/resources/application-dev.properties) lee estos
valores del entorno. Los valores por defecto son solo para desarrollo local; en cualquier otro
entorno defínelos explícitamente y no los publiques.

| Variable | Propiedad | Uso |
|---|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | `spring.datasource.*` | Conexión a PostgreSQL |
| `BOOTSTRAP_ADMIN_ENABLED` | `app.bootstrap.enabled` | Crea el superadmin al arrancar |
| `ADMIN_USERNAME`, `ADMIN_EMAIL` | `app.bootstrap.username`, `app.bootstrap.email` | Identidad del superadmin |
| `ADMIN_PASSWORD` | `app.bootstrap.password` | Clave inicial del superadmin |
| `JWT_SECRET`, `JWT_ISSUER`, `JWT_EXPIRATION` | `security.jwt.*` | Firma HMAC256 y vida del token |
| `CORS_ALLOWED_ORIGINS` | `app.cors.allowed-origins` | Orígenes permitidos (lista separada por comas) |

Para entrar como superadmin en `dev`, define `ADMIN_PASSWORD` antes de `bootRun`
(debe cumplir la regla de contraseñas: mínimo 6 caracteres, 1 mayúscula y 1 carácter especial):

```bash
ADMIN_PASSWORD='<tu-clave>' ./gradlew bootRun          # Git Bash / Linux
$env:ADMIN_PASSWORD='<tu-clave>'; .\gradlew.bat bootRun # PowerShell
```

## Frontend estático

El frontend no tiene `package.json`, bundler ni dependencias: basta un servidor HTTP estático en
el puerto `5500`. Elige una de estas tres opciones:

1. Desde la raíz del repositorio:

   ```bash
   npx serve frontend -l 5500
   ```

2. Dentro de `frontend/`:

   ```bash
   cd frontend
   python -m http.server 5500
   ```

3. Extensión **Live Server** (VS Code / Kiro) configurada en el puerto `5500`
   (`liveServer.settings.port: 5500`, y `liveServer.settings.root: "/frontend"` si abres la raíz
   del repositorio).

Después abre `http://localhost:5500/index.html`.

> ⚠️ **No abras los HTML con `file://`** (doble clic en el archivo). El origen pasa a ser `null`,
> el backend rechaza la petición por CORS y el navegador bloquea la carga de los ES Modules
> (`<script type="module">`). Usa siempre una de las tres opciones anteriores.

- **URL de la API:** `API_BASE_URL = "http://localhost:8051"` en
  [`frontend/Scripts/config/api.config.js`](frontend/Scripts/config/api.config.js).
- **CORS:** el backend acepta los orígenes de `app.cors.allowed-origins` (variable
  `CORS_ALLOWED_ORIGINS`); los valores por defecto incluyen `http://localhost:5500` y
  `http://127.0.0.1:5500`.
  Si sirves el frontend en otro puerto u host, añádelo a esa lista.

### Páginas

Tras el login, `homeForRole()` de
[`frontend/Scripts/modules/sidebar-toggle.js`](frontend/Scripts/modules/sidebar-toggle.js) envía a
cada usuario a su portal: `ADMIN`/`SUPERADMIN` → `superadmin.html`, `TECHNICIAN`/`TECH`/`TECNICO`
→ `technician.html` y cualquier otro rol (incluidos los personalizados) → `user.html`. La misma
función protege cada página: si el rol de la sesión no corresponde al portal, redirige.

| Página | Rol(es) con acceso | Componente principal | Propósito |
|---|---|---|---|
| `index.html` | Pública | `#login-form`, `#register-dialog`, `<sd-change-password-modal>` | Login, registro público y cambio de clave de primer ingreso |
| `superadmin.html` | `ADMIN`, `SUPERADMIN` | `RevenueChart` | KPIs globales y curva anual de incidencias |
| `newuser.html` | `ADMIN`, `SUPERADMIN` | `<sd-user-list>` + `<sd-user-form-modal>` | Listado y alta de usuarios con rol y permisos |
| `userlist.html` | `ADMIN`, `SUPERADMIN` | `<sd-user-directory>` | Editar, restablecer clave y eliminar usuarios |
| `roleselector.html` | `ADMIN`, `SUPERADMIN` | `<sd-role-assignment>` | Rol único, permisos individuales y catálogo de roles/permisos |
| `techguys.html` | `ADMIN`, `SUPERADMIN` | `<sd-technician-directory>` | Carga activa, disponibilidad y especialidad de técnicos |
| `assignation.html` | `ADMIN`, `SUPERADMIN` | `<sd-ticket-assign>` | Asignar y reasignar tickets según carga |
| `ticketlist.html` | `ADMIN`, `SUPERADMIN` | `<sd-ticket-list>` | Monitoreo de todos los tickets |
| `technician.html` | `TECHNICIAN`, `TECH`, `TECNICO` | `<sd-technician-dashboard>`, `<sd-assigned-tickets>`, `<sd-ticket-list>` | Portal técnico con vistas por hash: `#overview`, `#assigned-tickets`, `#resolved-tickets`, `#general-queue` |
| `user.html` | `USER` y roles personalizados | `<sd-user-dashboard>` | KPIs propios y solicitudes recientes |
| `create-ticket.html` | `USER` y roles personalizados | `<sd-user-portal mode="create-ticket">` | Crear ticket (contadores `N / 150` y `N / 2000`) |
| `my-tickets.html` | `USER` y roles personalizados | `<sd-user-portal mode="my-tickets">` | Mis tickets, detalle, edición en `OPEN` y confirmación de cierre |

### Modales `<dialog>`

Todos los modales son `<dialog>` nativos con `aria-labelledby`. Reglas comunes: apertura con
`if (!dialog.open) dialog.showModal()`, errores inline con `role="alert"` (nunca `alert()`,
`confirm()` ni `prompt()`), cierre por clic en el fondo (`e.target === dialog`) y `Escape`
bloqueado mientras hay un envío en curso.

| # | Ubicación | Selector | Endpoint | Reglas |
|---|---|---|---|---|
| 1 | `index.html` (`main.js`) | `#register-dialog` | `POST /api/auth/register` | Fondo cierra; `Escape` bloqueado durante el envío |
| 2 | `<sd-change-password-modal>` | `#change-pwd-dialog` | `POST /api/auth/change-password` | Fondo y `Escape` solo con `voluntary: true`; obligatorio en primer ingreso |
| 3 | `<sd-user-form-modal>` | `dialog.modal` | `POST /api/user/add` | Fondo cierra; `Escape` bloqueado durante el envío |
| 4 | `<sd-user-directory>` | `#confirm-dialog` | `DELETE /api/user/delete/{name}` | Confirmación inline; `Escape` bloqueado durante el envío |
| 5 | `<sd-user-directory>` | `#edit-dialog` | `PUT /api/user/update`, `GET /api/user/{username}/permissions` | Fondo cierra; `Escape` bloqueado durante el envío |
| 6 | `<sd-user-directory>` | `#reset-dialog` | `POST /api/user/{username}/reset-password` | Fondo cierra; `Escape` bloqueado durante el envío |
| 7 | `<sd-role-assignment>` | `dialog.confirm` | — (confirma descartar cambios) | Fondo cierra; `Escape` limpia el usuario pendiente |
| 8 | `<sd-technician-directory>` | `#confirm-dialog` | `DELETE /api/user/delete/{name}` | Confirmación inline; `Escape` bloqueado durante el envío |
| 9 | `<sd-technician-directory>` | `#tech-edit-dialog` | `PATCH /api/technicians/{username}` | Especialidad ≤ 100 caracteres; `Escape` bloqueado durante el envío |
| 10 | `<sd-assigned-tickets>` | `#ticket-modal` | `POST .../transitions`, `GET/POST .../comments`, `GET .../history` | Comentarios `PUBLIC`/`INTERNAL`; `Escape` bloqueado durante el envío |
| 11 | `<sd-user-portal>` | `#mt-modal` | `PUT /api/tickets/{id}`, `POST .../transitions`, `GET/POST .../comments`, `GET .../history` | Edición solo en `OPEN`, `CONFIRM_CLOSE` en `RESOLVED`; `409` inline |

### Cobertura de API

El frontend consume los 34 endpoints lógicos del backend. Todas las rutas pasan por
`apiRequest()` de [`config/http-client.js`](frontend/Scripts/config/http-client.js) y cada
parámetro de ruta por `encodeURIComponent()`.

| Controlador | Endpoints | Rutas | Consumidor en `frontend/Scripts/` |
|---|---|---|---|
| `AuthController` | 4 | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/auth/change-password` | `main.js`, `components/change-password-modal.js` |
| `UserController` | 10 | `GET /api/user/all`, `POST /api/user/add`, `PUT /api/user/update`, `DELETE /api/user/delete/{name}`, `POST /api/user/{username}/reset-password`, `GET /api/user/{username}/permissions`, `POST /api/user/assignRole`, `POST /api/user/assignPermission`, `DELETE /api/user/{username}/permissions/{permission}`, `GET /api/user/permissions` | `services/user.service.js`, `services/access.service.js`, `services/permission.service.js` (fallback), `services/technician.service.js` (baja) |
| `SecurityCatalogController` | 6 | `GET /api/roles`, `POST /api/roles`, `PUT /api/roles/{role}/permissions/{permission}`, `DELETE /api/roles/{role}/permissions/{permission}`, `GET /api/permissions`, `POST /api/permissions` | `services/role.service.js`, `services/permission.service.js` |
| `TicketController` | 4 | `GET /api/tickets?status&priority&category`, `POST /api/tickets`, `GET /api/tickets/{id}`, `PUT /api/tickets/{id}` | `services/ticket.service.js` |
| `TicketAssignmentController` | 2 | `PUT /api/tickets/{id}/assign`, `PUT /api/tickets/{id}/reassign` | `services/ticket.service.js` |
| `TicketLifecycleController` | 1 | `POST /api/tickets/{id}/transitions` | `services/ticket.service.js` |
| `CommentController` | 2 | `GET /api/tickets/{id}/comments`, `POST /api/tickets/{id}/comments` | `services/ticket.service.js` |
| `StatusHistoryController` | 1 | `GET /api/tickets/{id}/history` | `services/ticket.service.js` |
| `TechnicianController` | 3 | `GET /api/technicians`, `GET /api/technicians/available`, `PATCH /api/technicians/{username}` | `services/technician.service.js` |
| `DashboardController` | 1 | `GET /api/dashboard/stats` | `services/ticket.service.js` |

Los alias del backend `PATCH .../assign`, `PATCH .../status`, `/api/users/technicians` y
`/api/reports/summary` existen pero el frontend no los usa.

## Pruebas del frontend

```bash
# Sintaxis de cada módulo JS (desde la raíz del repositorio)
for f in $(find frontend/Scripts -name "*.js"); do node --check "$f" || echo "FALLO: $f"; done

# Pruebas de propiedades y unitarias con node:test (sin npm)
node --test "tests/frontend/**/*.test.mjs"
```

En Node 24, `node --test tests/frontend` no resuelve el directorio como en versiones anteriores;
usa la forma con glob entre comillas.

Las pruebas viven en [`tests/frontend/`](tests/frontend), fuera de `frontend/`, y usan un generador
con semilla fija ([`gen.mjs`](tests/frontend/gen.mjs)) de al menos 100 casos por propiedad:

| Archivo | Propiedad | Módulo bajo prueba |
|---|---|---|
| [`escape-html.test.mjs`](tests/frontend/escape-html.test.mjs) | 1. `escapeHtml` neutraliza HTML y es reversible | `utils/shadow-styles.js` |
| [`role-router.test.mjs`](tests/frontend/role-router.test.mjs) | 2. `homeForRole` es total y estable | `modules/sidebar-toggle.js`, `main.js` |
| [`access-diff.test.mjs`](tests/frontend/access-diff.test.mjs) | 3. `diffAccess` aplica exactamente las diferencias | `utils/access-diff.js` |
| [`ticket-labels.test.mjs`](tests/frontend/ticket-labels.test.mjs) | 4. Etiquetas ES/EN equivalentes | `constants/messages.tickets.es.js` |
| [`http-client.test.mjs`](tests/frontend/http-client.test.mjs) | 5. Mensaje de errores de validación (`errors` unidos con ` · `) | `config/http-client.js` |

## Kiro Powers

El proyecto se construyó con Kiro. Toda la configuración está versionada en `.kiro/`.

### Steering

| Archivo | Contenido |
|---|---|
| [`product.md`](.kiro/steering/product.md) | Capacidades, roles base, primer ingreso, identidad visual y flujos de las 12 páginas |
| [`tech.md`](.kiro/steering/tech.md) | Stack backend (Spring Boot 4.1.1, Java 21) y frontend zero-build, servidor en 5500 y comandos de verificación |
| [`structure.md`](.kiro/steering/structure.md) | Árbol del repositorio, inventario del frontend y regla de rutas exact-case |
| [`security-and-api-rules.md`](.kiro/steering/security-and-api-rules.md) | Autenticación JWT, patrones de validación, autorización, códigos HTTP, XSS y modales seguros |

### Specs

| Spec | Alcance |
|---|---|
| [`user-rbac-and-catalog`](.kiro/specs/user-rbac-and-catalog/requirements.md) | Registro, login JWT, cambio de clave, gestión de usuarios, catálogo de roles/permisos, perfil técnico y seguridad transversal |
| [`ticket-lifecycle-and-assignment`](.kiro/specs/ticket-lifecycle-and-assignment/requirements.md) | Creación y edición de tickets, asignación/reasignación, transiciones, comentarios, historial y métricas |
| [`static-frontend-web-components`](.kiro/specs/static-frontend-web-components/requirements.md) | Frontend estático con Web Components, cobertura de los 34 endpoints y auditoría |

Cada spec tiene `requirements.md`, `design.md` y `tasks.md`.

### Hooks

| Hook | Disparador | Acción |
|---|---|---|
| [`backend-test-on-save`](.kiro/hooks/backend-test-on-save.kiro.hook) | Al editar `backend/src/**/*.java` | Ejecuta las pruebas de Gradle |
| [`frontend-syntax-and-case-check`](.kiro/hooks/frontend-syntax-and-case-check.kiro.hook) | Al editar `frontend/**/*.js`, `*.html` o `*.css` | Valida sintaxis JS, rutas exact-case, modales seguros y XSS |
| [`full-audit-manual`](.kiro/hooks/full-audit-manual.kiro.hook) | Manual (bajo demanda) | Auditoría completa con la skill `servicedesk-full-audit` |
| [`spec-tasks-sync`](.kiro/hooks/spec-tasks-sync.kiro.hook) | Al terminar el agente (`agentStop`) | Comprueba que `tasks.md` y la matriz de 34 endpoints sigan sincronizados con el frontend |

### Skills

| Skill | Cuándo se activa |
|---|---|
| [`servicedesk-endpoint-contract`](.kiro/skills/servicedesk-endpoint-contract/SKILL.md) | Crear o cambiar un endpoint de punta a punta: DTO `record`, servicio, `@PreAuthorize`, OpenAPI, servicio JS, Web Component y prueba |
| [`webcomponent-shadow-ui`](.kiro/skills/webcomponent-shadow-ui/SKILL.md) | Crear o editar un componente `sd-*`: `attachStyles`, `escapeHtml`, diálogos seguros y los cuatro estados |
| [`servicedesk-full-audit`](.kiro/skills/servicedesk-full-audit/SKILL.md) | Antes de cerrar un hito o un commit de auditoría: Gradle sin warnings, 34 endpoints, `node --check`, exact-case, marca y `tasks.md` |

### MCP

Definidos en [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json):

| Servidor | Paquete | Uso |
|---|---|---|
| `postgres` | `@modelcontextprotocol/server-postgres` (`npx`) | Consultas de solo lectura a la BD `servicedesk` local |
| `fetch` | `mcp-server-fetch` (`uvx`) | Contrastar el contrato vivo en `http://localhost:8051/v3/api-docs` |
| `context7` | `@upstash/context7-mcp` (`npx`) | Documentación actualizada de librerías |

`mcp-server-fetch` bloquea por defecto las direcciones privadas y `localhost` (resuelve a `::1`).
Para verificar el contrato contra el backend local hay que lanzarlo con `--allow-private-ips`
(añadirlo a `args` en `mcp.json`, ver la
[documentación de mcp-server-fetch](https://pypi.org/project/mcp-server-fetch/)); si no, el
contrato se contrasta leyendo los controladores.

## Convenciones de commits

- [Conventional Commits](https://www.conventionalcommits.org/) con mensajes en inglés:
  `tipo(ámbito): descripción`, por ejemplo
  `feat(frontend-components): implement shadow dom web components and modals` o
  `docs(readme): document static frontend serving and kiro powers`.
- Un commit por hito, tras revisar `git status` y `git diff --staged`.
