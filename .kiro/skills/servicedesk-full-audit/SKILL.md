---
name: servicedesk-full-audit
description: Checklist de auditoría total de Service Desk - pruebas Gradle sin warnings, cobertura de los 34 endpoints en el frontend, node --check sobre frontend/Scripts, validación exact-case de rutas HTML/imports/CSS/Assets, marca de identidad y sincronización de .kiro/specs/**/tasks.md. Actívala antes de cerrar un hito, antes de un commit de auditoría o cuando el usuario pida una auditoría completa.
---

# Service Desk — Auditoría completa

Ejecuta cada paso y reporta el resultado **real** observado. Si una herramienta externa
(PostgreSQL, MCP, servidor) no está disponible, dilo explícitamente; no simules salidas.

## 1. Backend

```powershell
cd backend
.\gradlew.bat clean test --warning-mode all
```

- Revisa que no haya líneas `warning:` del compilador (`-Xlint:all` está activo).
- Confirma en `build/test-results/test/*.xml`: `JwtUtilTests` = 2 tests, `ServiceDeskApplicationTests` = 22 tests (CP-01–CP-22), 0 fallos.

## 2. Cobertura de endpoints (34 lógicos, 10 controladores)

| Controlador | Endpoints |
|---|---|
| AuthController | register, login, change-password, me (4) |
| UserController | all, add, update, assignRole, assignPermission, delete permission, user permissions, permission names, delete, reset-password (10) |
| SecurityCatalogController | GET/POST roles, GET/POST permissions, PUT/DELETE rol-permiso (6) |
| TicketController | POST, GET list, GET by id, PUT (4) |
| TicketAssignmentController | assign (PUT/PATCH), reassign (2) |
| TicketLifecycleController | transitions/status (1) |
| CommentController | GET, POST (2) |
| StatusHistoryController | GET (1) |
| TechnicianController | GET, GET available, PATCH (3) |
| DashboardController | stats/summary (1) |

- Con el backend levantado: `GET http://localhost:8051/v3/api-docs` (MCP `fetch`) y cuenta rutas/métodos.
- En el frontend, busca cada ruta en `frontend/Scripts/services/*.js`:

```powershell
Select-String -Path frontend/Scripts/services/*.js -Pattern '/api/' | ForEach-Object { $_.Line.Trim() }
```

## 3. Sintaxis JS

```powershell
Get-ChildItem frontend/Scripts -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE) { "FAIL $($_.FullName)" } }
```

## 4. Exact-case de rutas

- Extrae `src=`, `href=` de cada `.html`, los `import ... from "..."` de cada `.js`,
  las llamadas `attachStyles(..., "...")` y los `@import` de CSS.
- Resuelve cada ruta relativa y compara **carácter a carácter** con el nombre real en disco
  (`Get-ChildItem` del directorio padre, comparación `-ceq`). Cualquier diferencia es un fallo.

## 5. Reglas de frontend

```powershell
Select-String -Path frontend/Scripts -Recurse -Pattern 'alert\(' 
Select-String -Path frontend/Scripts/components/*.js -Pattern 'showModal\(\)' | Where-Object { $_.Line -notmatch '!\w+\.open' }
```

- Ninguna coincidencia de `alert(`; todo `showModal()` protegido por `!dialog.open`.
- Revisa `innerHTML` con interpolación `${...}` sin `escapeHtml`.

## 6. Identidad

- Busca nombres ajenos al dominio (nombres de plantilla, proyectos previos o ejemplos genéricos)
  en `backend/`, `frontend/`, `README.md` y `.kiro/`. Solo debe aparecer **Service Desk**
  (`service-desk`, `servicedesk`, `com.servicedesk.api`, `sd-`).

## 7. Base de datos (MCP `postgres`)

- Con el perfil `dev` arrancado una vez, consulta `information_schema.tables` en `servicedesk` y
  confirma las 12 tablas (`user`, `app_role`, `app_permission`, `user_role`, `role_permission`,
  `user_permission`, `tickets`, `technician_profiles`, `ticket_assignment_logs`,
  `ticket_lifecycle_rules`, `ticket_status_history`, `ticket_comments`) y los seeds (20 permisos,
  3 roles, 5 reglas, `superadmin`).

## 8. Specs y Git

- En `.kiro/specs/**/tasks.md`, solo `[x]` en tareas implementadas **y** verificadas.
- `git status` limpio; ningún `.env`, `build/`, `.gradle/`, `*.log` versionado; `.kiro/` sí versionado.
- `git log --oneline`: un commit Conventional Commits en inglés por hito.
