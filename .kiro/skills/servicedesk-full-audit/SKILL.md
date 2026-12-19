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
- Si Gradle reporta `:test NO-SOURCE` (no existe `backend/src/test/java`), indícalo como bloqueo: no hay XML de resultados y las pruebas CP no se ejecutaron.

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

```bash
find frontend/Scripts -name '*.js' | while read -r f; do node --check "$f" || echo "FAIL $f"; done
grep -rhoE "'/api/[^'\"\`]*|\"/api/[^\"]*|\`/api/[^\`]*" frontend/Scripts | sort -u   # cobertura de los 34 endpoints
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
- Ninguna coincidencia de `confirm(` ni `prompt(` (además de `alert(`):

```powershell
Get-ChildItem frontend/Scripts -Recurse -Filter *.js | Select-String -Pattern '\b(alert|confirm|prompt)\('
```

```bash
grep -rnE '\b(alert|confirm|prompt)\(' frontend/Scripts
grep -rn 'showModal()' frontend/Scripts | grep -vE '!\w+\.open'
grep -rn 'innerHTML' frontend/Scripts | grep '\${' | grep -v escapeHtml
```

- `homeForRole()` definida **una sola vez** en `Scripts/modules/sidebar-toggle.js` e importada
  por `main.js`; sin ramas de rol paralelas (`SUPPORT`, `TECH`, ... fuera de esa función):

```bash
grep -rn 'function homeForRole' frontend/Scripts        # exactamente 1 coincidencia
grep -rn 'homeForRole' frontend/Scripts/main.js         # import + uso en getRedirectUrlForRole
grep -rnE '"(SUPERADMIN|TECHNICIAN|TECNICO|SUPPORT)"' frontend/Scripts | grep -v sidebar-toggle.js
```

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

## 9. Inventario del frontend estático

| Elemento | Esperado |
|---|---|
| Páginas HTML en `frontend/` | 12 (`index`, `superadmin`, `newuser`, `userlist`, `roleselector`, `techguys`, `assignation`, `ticketlist`, `technician`, `user`, `create-ticket`, `my-tickets`) |
| Assets en `frontend/Assets/` | 18 (favicon + 14 iconos + 3 en `Static/`) |
| Hojas CSS en `frontend/stylesheet/` | 23 (3 raíz + 17 componentes + 3 layouts) |
| Módulos JS en `frontend/Scripts/` | 42 |
| Web Components `sd-*` | 12 + clase `RevenueChart` (light DOM) |
| Endpoints lógicos consumidos | 34 |

```powershell
(Get-ChildItem frontend -Filter *.html).Count
(Get-ChildItem frontend/Assets -Recurse -File).Count
(Get-ChildItem frontend/stylesheet -Recurse -Filter *.css).Count
(Get-ChildItem frontend/Scripts -Recurse -Filter *.js).Count
Test-Path frontend/package.json, frontend/node_modules   # ambos False
```

```bash
ls frontend/*.html | wc -l                       # 12
find frontend/Assets -type f | wc -l             # 18
find frontend/stylesheet -name '*.css' | wc -l   # 23
find frontend/Scripts -name '*.js' | wc -l       # 42
grep -rhoE "customElements\.define\(\"sd-[a-z-]+\"" frontend/Scripts/components | sort -u | wc -l   # 12
test ! -e frontend/package.json && test ! -e frontend/node_modules && echo "zero-build OK"
```

## 10. Modales `<dialog>` (11)

| # | Dueño | Selector |
|---|---|---|
| 1 | `index.html` / `main.js` | `#register-dialog` |
| 2 | `sd-change-password-modal` | `#change-pwd-dialog` |
| 3 | `sd-user-form-modal` | `dialog.modal` |
| 4–6 | `sd-user-directory` | `#confirm-dialog`, `#edit-dialog`, `#reset-dialog` |
| 7 | `sd-role-assignment` | `dialog.confirm` |
| 8–9 | `sd-technician-directory` | `#confirm-dialog`, `#tech-edit-dialog` |
| 10 | `sd-assigned-tickets` | `#ticket-modal` |
| 11 | `sd-user-portal` | `#mt-modal` |

Para cada modal comprueba: apertura con `if (!dialog.open) dialog.showModal()`, `aria-labelledby`,
cierre por fondo (`e.target === dialog`) salvo durante envíos, `cancel` → `preventDefault()` durante
envíos (y siempre en `#change-pwd-dialog` con `voluntary: false`) y errores inline `role="alert"`.

```bash
grep -rnoE '<dialog[^>]*>' frontend/*.html frontend/Scripts/components | sort
grep -rnE 'register-dialog|change-pwd-dialog|confirm-dialog|edit-dialog|reset-dialog|tech-edit-dialog|ticket-modal|mt-modal' frontend --include='*.js' --include='*.html' -l
```

## 11. Servido estático (puerto 5500)

- Levanta el sitio desde la raíz del repositorio con `npx serve frontend -l 5500`
  (o `python -m http.server 5500` dentro de `frontend/`). Nunca `file://`.
- Cada página y cada asset deben responder `200`:

```bash
for p in index superadmin newuser userlist roleselector techguys assignation ticketlist \
         technician user create-ticket my-tickets; do
  printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:5500/$p.html")" "$p.html"
done
(cd frontend && find Assets stylesheet Scripts -type f) | while read -r f; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:5500/$f")
  [ "$code" = "200" ] || echo "FAIL $code $f"
done
```

```powershell
Get-ChildItem frontend -Filter *.html | ForEach-Object {
  "{0} {1}" -f (Invoke-WebRequest "http://localhost:5500/$($_.Name)" -UseBasicParsing).StatusCode, $_.Name }
```

- Si el servidor no puede levantarse, reporta el paso como "no ejecutado" con el motivo.

## 12. Pruebas de propiedades (opcional)

```bash
node --test "tests/frontend/**/*.test.mjs"   # node:test, sin npm; los archivos viven fuera de frontend/
```

- Reporta el número real de pruebas y fallos; si `tests/frontend/` no existe todavía, indícalo.
