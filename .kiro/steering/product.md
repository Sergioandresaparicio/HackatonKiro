---
inclusion: always
---

# Service Desk — Producto

**Service Desk** es la plataforma web de mesa de ayuda de la organización. Centraliza la
recepción, priorización, asignación, seguimiento y resolución de incidencias técnicas
(tickets), además de la administración granular de usuarios, roles y permisos (RBAC).

## Capacidades del producto

- **Recepción:** cualquier usuario autenticado con rol `USER` (o permiso `TICKET_CREATE`)
  registra incidencias con título, descripción, categoría y prioridad.
- **Priorización:** prioridades `BAJA`, `MEDIA`, `ALTA`, `CRITICA` (se aceptan alias en inglés
  `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` y se normalizan al valor canónico en español).
- **Asignación:** un `ADMIN` asigna o reasigna tickets a técnicos (`TECHNICIAN`) viendo su carga
  activa (`activeTicketsCount`) y especialidad.
- **Seguimiento:** ciclo de vida `OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED` controlado
  por reglas persistidas en `ticket_lifecycle_rules`.
- **Comentarios:** `PUBLIC` (visibles para el solicitante) e `INTERNAL` (solo `ADMIN` y técnico
  asignado). No se comenta sobre tickets `CLOSED`.
- **Historial inmutable:** cada creación, asignación y transición queda en `ticket_status_history`
  y cada asignación/reasignación en `ticket_assignment_logs`. Nunca se edita ni se borra.
- **Resolución y cierre:** el técnico asignado resuelve y el solicitante confirma el cierre.

## Roles base

| Rol | Propósito |
|-----|-----------|
| `ADMIN` | Administra usuarios, roles, permisos, técnicos y asignaciones. Tiene todos los permisos. |
| `TECHNICIAN` | Atiende los tickets asignados, cambia su estado y comenta (público/interno). |
| `USER` | Crea y consulta sus propios tickets, comenta públicamente y confirma el cierre. |

Además se soportan **roles personalizados** creados desde el catálogo (`/api/roles`) con
permisos granulares (`TICKET_READ_ALL`, `REPORT_READ`, etc.) y **permisos adicionales por
usuario** (`user_permission`). Cada usuario tiene exactamente **un** rol.

## Primer ingreso

Los usuarios creados por un administrador nacen con `mustChangePassword = true`. Al iniciar
sesión, el frontend intercepta el flujo con `<sd-change-password-modal>` y no permite continuar
hasta cambiar la clave. El registro público crea usuarios `USER` con `mustChangePassword = false`.

## Identidad visual

- Nombre: **Service Desk** (código: `service-desk`, `servicedesk`, prefijo de componentes `sd-`).
- Paleta dark-navy (`#010e24`, `#011e44`, `#062654`, `#0c326d`), acento coral `#e75c69`,
  cyan `#22d3ee` y acentos de datos `#9d7cff`, `#34d399`, `#fbbf24`, `#f472b6`.
- Tipografías: `Hanken Grotesk` (titulares), `Inter` (texto), `JetBrains Mono` (datos/IDs).
- Textos de interfaz en español.

## Experiencia Web Estática y Flujos UI

El frontend es un sitio estático (`frontend/`) servido por HTTP en `http://localhost:5500` que
consume la API real en `http://localhost:8051`. Cada usuario aterriza en el portal de su rol:
`ADMIN`/`SUPERADMIN` → Administrador, `TECHNICIAN`/`TECH`/`TECNICO` → Técnico y cualquier otro
rol (incluidos los roles personalizados) → Usuario.

### Vista pública

| Página | Acceso | Contenido principal |
|--------|--------|---------------------|
| `index.html` | Pública | Formulario `#login-form` (usuario o email + contraseña), modal `#register-dialog` para el registro público y `<sd-change-password-modal>` para el primer ingreso |

### Portal Administrador (7 páginas)

| Página | Rol | Componente principal | Propósito |
|--------|-----|----------------------|-----------|
| `superadmin.html` | `ADMIN` | `RevenueChart` (`#revenue-chart-template`) | Dashboard con KPIs globales (Abiertos, En Proceso / Asignados, Resueltos / Cerrados, Tasa de Resolución) y curva anual de incidencias |
| `newuser.html` | `ADMIN` | `<sd-user-list>` + `<sd-user-form-modal>` | Listado de usuarios y alta con rol y permisos |
| `userlist.html` | `ADMIN` | `<sd-user-directory>` | Editar, restablecer clave y eliminar usuarios finales |
| `roleselector.html` | `ADMIN` | `<sd-role-assignment>` | Asignar rol único, permisos individuales y gestionar el catálogo de roles/permisos |
| `techguys.html` | `ADMIN` | `<sd-technician-directory>` | Carga activa, disponibilidad y especialidad de cada técnico |
| `assignation.html` | `ADMIN` | `<sd-ticket-assign>` | Asignar y reasignar tickets priorizando técnicos con menor carga |
| `ticketlist.html` | `ADMIN` | `<sd-ticket-list>` | Monitoreo de todos los tickets con su estado |

### Portal Técnico (1 página, 4 vistas por hash)

| Página | Vista (hash) | Rol | Componente principal |
|--------|--------------|-----|----------------------|
| `technician.html` | `#overview` | `TECHNICIAN` | `<sd-technician-dashboard>` (KPIs, curva "Rendimiento Técnico", cola por prioridad) |
| `technician.html` | `#assigned-tickets` | `TECHNICIAN` | `<sd-assigned-tickets>` con filtro `ALL` y modal `#ticket-modal` |
| `technician.html` | `#resolved-tickets` | `TECHNICIAN` | `<sd-assigned-tickets>` con filtro `RESOLVED` |
| `technician.html` | `#general-queue` | `TECHNICIAN` | `<sd-ticket-list>` (cola general) |

La navegación por hash la gestiona `modules/technician-nav.js`: muestra solo la vista activa y
marca su enlace del menú.

### Portal Usuario y roles personalizados (3 páginas)

| Página | Rol | Componente principal | Propósito |
|--------|-----|----------------------|-----------|
| `user.html` | `USER` o rol personalizado | `<sd-user-dashboard>` | KPIs propios, curva "Flujo de Mis Solicitudes" y solicitudes recientes |
| `create-ticket.html` | `USER` o rol personalizado | `<sd-user-portal mode="create-ticket">` | Crear ticket con contadores `N / 150` y `N / 2000` |
| `my-tickets.html` | `USER` o rol personalizado | `<sd-user-portal mode="my-tickets">` | Mis tickets por pestañas, detalle en `#mt-modal`, edición mientras está `OPEN` y confirmación de cierre (`CONFIRM_CLOSE`) cuando está `RESOLVED` |

### Cambio de contraseña

- **Obligatorio (primer ingreso):** si el login responde `mustChangePassword === true`, el
  frontend abre `<sd-change-password-modal>` con `promptChangePassword({ token, username,
  currentPassword, voluntary: false })` antes de redirigir. El diálogo `#change-pwd-dialog` no se
  cierra con `Escape` ni con clic en el fondo. Si el usuario cancela, se ejecuta
  `sessionStorage.clear()` y se vuelve a `index.html`; no hay forma de continuar sin cambiar la clave.
- **Voluntario:** en toda página autenticada la cabecera muestra el botón
  `#header-change-pwd-btn`, que abre el mismo modal con `voluntary: true` (se puede cancelar o
  cerrar con `Escape`/fondo).
- La nueva clave debe cumplir `PASSWORD_PATTERN`, ser distinta de la actual y coincidir con su
  confirmación; los errores se muestran dentro del modal.

### Estados visuales

Todo componente que carga datos presenta cuatro estados, con textos en español:

| Estado | Presentación |
|--------|--------------|
| Cargando (`loading`) | "Cargando..." con `aria-busy="true"` |
| Vacío (`empty`) | Mensaje del recurso (por ejemplo, "No hay tickets para mostrar.") con `role="status"` |
| Error (`error`) | Mensaje en español con `role="alert"` y botón **Reintentar** |
| Datos (`data`) | Contenido del componente |

Las confirmaciones (eliminar, descartar cambios, reasignar, cerrar ticket) y los errores de una
acción se muestran inline dentro de modales `<dialog>` nativos. Nunca se usan `alert()`,
`confirm()` ni `prompt()` del navegador.
