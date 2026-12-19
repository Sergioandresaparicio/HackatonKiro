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
