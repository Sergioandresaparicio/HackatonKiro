# Implementation Plan: Service Desk Static Frontend

## Overview

Plan en 7 hitos. Cada hito termina con verificación y un commit Conventional Commits en inglés
(revisando antes `git status` y `git diff --staged`). Nunca se ejecuta `git push`.

## Tasks

- [x] 1. Hito 1: extender la configuración `.kiro/`
  - [x] 1.1 Añadir a `.kiro/steering/product.md` la sección `## Experiencia Web Estática y Flujos UI` (3 portales, `index.html`, cambio de clave obligatorio/voluntario, estados en español)
    - _Requirements: 1.1, 1.2_
  - [x] 1.2 Añadir a `.kiro/steering/tech.md` la sección `## Frontend Estático (Zero-Build Web Components)` (puerto 5500, prohibición de `file://`, stack y prohibiciones)
    - _Requirements: 1.1, 1.3_
  - [x] 1.3 Añadir a `.kiro/steering/structure.md` la sección `## Estructura Detallada del Frontend Estático` (árbol 12/18/23/42, exact-case, `sd-`/`--sd-*`) y corregir las referencias a `escape-html.js` y `password.validator.js`
    - _Requirements: 1.1, 1.4_
  - [x] 1.4 Añadir a `.kiro/steering/security-and-api-rules.md` la sección `## Reglas de Seguridad, Modales y Validación Frontend` (XSS, `encodeURIComponent`, login, Role_Router, 401, logout, modales, patrones, ES/EN)
    - _Requirements: 1.1, 1.5_
  - [x] 1.5 Ampliar `requirements.md`, `design.md` y `tasks.md` de `ticket-lifecycle-and-assignment` con criterios EARS de UI, `flowchart LR`, contrato de `attachStyles()`, tabla de estados/modales y subtareas trazadas a `REQ-*`
    - _Requirements: 1.1, 1.6_
  - [x] 1.6 Ampliar `requirements.md`, `design.md` y `tasks.md` de `user-rbac-and-catalog` con criterios EARS de login, modales y componentes de administración, flujo `CustomEvent`, `access-diff.js`, fallback 403 y `sessionStorage`
    - _Requirements: 1.1, 1.7_
  - [x] 1.7 Actualizar `frontend-syntax-and-case-check.kiro.hook` (añadir `frontend/**/*.css` y las comprobaciones de modales/XSS), `spec-tasks-sync.kiro.hook` (matriz de 34 endpoints) y `full-audit-manual.kiro.hook` (modales y servido estático)
    - _Requirements: 1.8, 1.9, 1.10_
  - [x] 1.8 Ampliar las skills `webcomponent-shadow-ui`, `servicedesk-endpoint-contract` y `servicedesk-full-audit` conservando el frontmatter YAML
    - _Requirements: 1.1, 1.11_
  - [x] 1.9 Verificar `.kiro/settings/mcp.json` y consultar `http://localhost:8051/v3/api-docs` con el MCP `fetch`; si no responde, contrastar con los controladores y DTOs de `backend/src` y registrar que el contraste en vivo no se ejecutó
    - _Requirements: 1.12, 2.1, 2.2, 2.3_
  - [x] 1.10 Validar el formato de las specs modificadas, revisar `git status`/`git diff --staged` y crear el commit `docs(kiro): extend steering, specs, hooks, and skills for static frontend`
    - _Requirements: 23.8, 23.9, 23.10_

- [x] 2. Hito 2: assets y sistema visual
  - [x] 2.1 Crear `Assets/favicon.svg` y los 14 iconos SVG de `Assets/Icons/` con `currentColor` y `viewBox` uniformes
    - _Requirements: 4.1_
  - [x] 2.2 Crear `Assets/Static/Logo1.svg`, `Logo2.svg` y generar `logo-brand.png` con un script de Node (`zlib`) sin dependencias
    - _Requirements: 4.1_
  - [x] 2.3 Crear `stylesheet/tokens.css` (superficies, señales, neutros, datos, tipografías, espaciado 8px, radios, elevación, dimensiones de login), `base.css` y `main.css` con el orden exacto de `@import`
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6_
  - [x] 2.4 Crear las hojas compartidas `card`, `field`, `button`, `app-header`, `revenue-chart`, `role-dashboard` y `shadow-theme` en `stylesheet/components/`
    - _Requirements: 4.7, 4.8_
  - [x] 2.5 Crear las 10 hojas por componente (`assigned-tickets`, `change-password-modal`, `role-assignment`, `technician-directory`, `ticket-assign`, `ticket-list`, `user-directory`, `user-form-modal`, `user-list`, `user-portal`) con insignias de estado y estilos de `<dialog>`
    - _Requirements: 4.7, 16.6_
  - [x] 2.6 Crear `stylesheet/layouts/login.css`, `superadmin.css` y `user.css` (Page_Shell, sidebar responsive)
    - _Requirements: 4.7, 4.8_
  - [x] 2.7 Verificar el inventario (18 assets, 23 CSS), los `@import` exact-case y crear el commit `feat(frontend-ui): add service desk svg assets and css design tokens`
    - _Requirements: 3.5, 4.1, 4.7, 23.8, 23.9_

- [x] 3. Hito 3: capa base JS y servicios
  - [x] 3.1 Crear `config/api.config.js` y `config/http-client.js` (`apiRequest`, `ApiError`, `extractMessage`, token explícito, red caída, `401` con limpieza y redirección)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_
  - [x] 3.2 Crear los 6 módulos `constants/messages*.es.js` con `errors.byStatus` y mapas ES/EN de categoría, prioridad, estado y transición
    - _Requirements: 6.6, 8.9_
  - [x] 3.3 Crear `utils/shadow-styles.js` (`attachStyles`, `escapeHtml`), `utils/access-diff.js` y `utils/user-page.utils.js`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 14.2_
  - [x] 3.4 Crear `validators/new-user.validator.js` y `mappers/user-view.mapper.js`
    - _Requirements: 8.1, 8.2, 8.4, 12.1_
  - [x] 3.5 Crear `user.service.js`, `access.service.js`, `role.service.js` y `permission.service.js` (fallback `403`) con `encodeURIComponent()` en rutas
    - _Requirements: 6.9, 9.2, 9.3, 9.4, 9.5, 9.6, 9.10_
  - [x] 3.6 Crear `ticket.service.js` (filtros con `URLSearchParams`) y `technician.service.js` (merge `/api/user/all` + `/api/technicians`)
    - _Requirements: 6.9, 9.7, 9.8, 9.9, 9.10_
  - [x] 3.7 Crear `modules/sidebar-toggle.js` (`homeForRole`, `enforceSessionGuard`, logout, toggle, `#header-change-pwd-btn` con `import()` dinámico), `login-form.js`, `password-toggle.js`, `technician-nav.js` y `superadmin-dashboard.js`
    - _Requirements: 7.1, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 10.1, 10.2, 17.1, 17.2_
  - [x]* 3.8 Escribir prueba de propiedad para `escapeHtml` en `tests/frontend/escape-html.test.mjs`
    - **Property 1: escapeHtml neutraliza HTML y es reversible**
    - **Validates: Requirements 5.3**
  - [x]* 3.9 Escribir prueba de propiedad para `homeForRole` en `tests/frontend/role-router.test.mjs`
    - **Property 2: clasificación de rol total y estable**
    - **Validates: Requirements 7.1**
  - [x]* 3.10 Escribir prueba de propiedad para `diffAccess` en `tests/frontend/access-diff.test.mjs`
    - **Property 3: diffAccess aplica exactamente las diferencias**
    - **Validates: Requirements 14.2**
  - [x]* 3.11 Escribir prueba de propiedad para los mapas ES/EN en `tests/frontend/ticket-labels.test.mjs`
    - **Property 4: etiquetas ES/EN equivalentes**
    - **Validates: Requirements 8.9, 18.6**
  - [x]* 3.12 Escribir prueba de propiedad para `extractMessage` en `tests/frontend/http-client.test.mjs`
    - **Property 5: mensaje de errores de validación**
    - **Validates: Requirements 6.5**
  - [x] 3.13 Checkpoint: `node --check` sobre los módulos creados, `node --test tests/frontend` si existen pruebas, y commit `feat(frontend-core): add http client, session guard, validators, and api services`
    - _Requirements: 23.1, 23.8, 23.9_

- [x] 4. Hito 4: Web Components y modales `<dialog>`
  - [x] 4.1 Implementar `<sd-change-password-modal>` con `#change-pwd-dialog` y `promptChangePassword()` (bloqueo de `Escape` y backdrop si `voluntary: false`, cancelación con cierre de sesión)
    - _Requirements: 8.3, 9.1, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_
  - [x] 4.2 Implementar `<sd-user-list>` (`reload`, `notify`, `user-add-requested`) y `<sd-user-form-modal>` con `dialog.modal` (roles sin `ADMIN`, ocultar permisos heredados, `user-created`)
    - _Requirements: 12.1, 12.2, 12.3, 12.5, 12.6, 12.7, 12.9, 12.10_
  - [x] 4.3 Implementar `<sd-user-directory>` con `#confirm-dialog`, `#edit-dialog` (chips de `effectivePermissions`) y `#reset-dialog` (`temporaryPassword`)
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7_
  - [x] 4.4 Implementar `<sd-role-assignment>` con `diffAccess`/`applyAccessChanges`, protección de `ADMIN`, `dialog.confirm` y panel CRUD de catálogo con reversión en `403`/`409`
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8_
  - [x] 4.5 Implementar `<sd-technician-directory>` con `#tech-edit-dialog` (`maxlength="100"`) y `#confirm-dialog` (`409` inline)
    - _Requirements: 8.8, 15.1, 15.2, 15.3, 15.4, 15.5_
  - [x] 4.6 Implementar `<sd-ticket-assign>` (etiquetas, orden por carga, assign/reassign con reintento único) y `<sd-ticket-list>` (tabla e insignias)
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_
  - [x] 4.7 Implementar `<sd-technician-dashboard>` (KPIs, curva anual, cola por prioridad ES/EN) y `<sd-assigned-tickets>` (pestañas, `#search-input`, `#ticket-modal`, `START_PROGRESS`/`RESOLVE`, comentarios, historial "Inicio", `setFilter`)
    - _Requirements: 17.3, 17.4, 17.5, 17.6, 17.7, 19.3_
  - [x] 4.8 Implementar `<sd-user-dashboard>` y `<sd-user-portal>` (`mode`, contadores, éxito, pestañas, `#mt-search`, `#mt-modal` con edición en `OPEN`, `CONFIRM_CLOSE`, filtro `INTERNAL`, `409` inline, formulario oculto en `CLOSED`)
    - _Requirements: 8.5, 8.6, 8.7, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 18.9, 19.3_
  - [x] 4.9 Implementar `RevenueChart` (template, 4 KPIs, 12 meses reales del año actual, tooltip por puntero y foco, estado `empty`)
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5_
  - [x] 4.10 Checkpoint: verificar en los 13 archivos el patrón común (Shadow DOM único, `#requestId`, `disconnectedCallback`, 4 estados, a11y, `customElements.get`, `escapeHtml`, `!dialog.open`, sin `alert/confirm/prompt`), `node --check` y commit `feat(frontend-components): implement shadow dom web components and modals`
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 20.9, 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 23.8_

- [x] 5. Hito 5: páginas HTML y controladores
  - [x] 5.1 Crear `index.html` (login, `#register-dialog`, `<sd-change-password-modal>`, Logo1/Logo2) y `Scripts/main.js` (payload `@`, `/api/auth/me`, sesión, primer ingreso, `getRedirectUrlForRole` sobre `homeForRole`)
    - _Requirements: 7.2, 8.3, 9.1, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10_
  - [x] 5.2 Crear las 7 páginas del Admin_Portal con Page_Shell y `data-portal="admin"`, incluida `superadmin.html` con `#revenue-chart-template`, y `pages/new-user.js` (orquestación de eventos)
    - _Requirements: 3.3, 4.8, 12.4, 12.8, 19.1_
  - [x] 5.3 Crear `technician.html` con las 4 secciones por hash y `data-portal="technician"`
    - _Requirements: 3.3, 17.1, 17.2_
  - [x] 5.4 Crear `user.html`, `create-ticket.html`, `my-tickets.html` con `data-portal="user"` y `pages/user-overview.js`, `pages/create-ticket.js`, `pages/my-tickets.js`
    - _Requirements: 3.3, 18.2_
  - [x] 5.5 Prueba de integración UI↔API con backend `dev` y `npx serve frontend -l 5500`: sin 404, login/registro, primer ingreso, guard por rol, logout, CRUD de usuarios, catálogo, técnicos, asignación y ciclo `OPEN → CLOSED`; reportar como "no ejecutada" lo que no pueda correrse
    - _Requirements: 3.6, 6.7, 7.3, 7.4, 7.5, 10.4, 16.5, 17.6, 18.7_
  - [x] 5.6 Verificar exact-case de las 12 páginas, `node --check` y crear el commit `feat(frontend-pages): build static html views and page entrypoints`
    - _Requirements: 3.5, 23.1, 23.8, 23.9_

- [x] 6. Hito 6: README
  - [x] 6.1 Actualizar `README.md` con las 3 opciones de servido en el puerto 5500, la advertencia `file://`, la tabla de 12 páginas y roles, la tabla de 11 modales y el resumen de Kiro Powers
    - _Requirements: 22.1, 22.2, 22.3, 22.4_
  - [x] 6.2 Revisar staging y crear el commit `docs(readme): document static frontend serving and kiro powers`
    - _Requirements: 23.8, 23.9_

- [x] 7. Hito 7: bucle de auditoría y cierre
  - [x] 7.1 Ejecutar `node --check` sobre todo `frontend/Scripts/**/*.js`, `node --test tests/frontend` si existe, y contar el inventario (12 HTML, 18 assets, 23 CSS, 42 JS, sin `package.json` ni `node_modules/`)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 23.1_
  - [x] 7.2 Ejecutar la verificación exact-case de `src`, `href`, `import`, `@import` y `attachStyles()` con un script de Node de un solo uso
    - _Requirements: 3.5, 23.2_
  - [x] 7.3 Auditar seguridad y modales: 0 `alert(`/`confirm(`/`prompt(`, 0 `innerHTML` sin `escapeHtml`, 0 `showModal()` sin `!x.open`, 11/11 modales con `aria-labelledby`, y `main.js`/`sidebar-toggle.js` usando el mismo `homeForRole`
    - _Requirements: 7.2, 20.9, 21.1, 21.5, 23.3_
  - [x] 7.4 Confirmar los 34 endpoints en `frontend/Scripts/` y contrastar con `/v3/api-docs` vía MCP `fetch` si el backend está en ejecución
    - _Requirements: 2.1, 2.2, 9.1, 23.4_
  - [x] 7.5 Auditar la marca (0 nombres o prefijos ajenos a Service Desk en `frontend/`, `README.md`, `.kiro/`)
    - _Requirements: 23.5_
  - [x] 7.6 Ejecutar `./gradlew clean test` y sincronizar `.kiro/specs/**/tasks.md`, steering, hooks y skills, marcando `[x]` solo lo implementado y verificado
    - _Requirements: 1.6, 1.7, 23.6_
  - [x] 7.7 Repetir 7.1–7.6 hasta una pasada sin ediciones; crear el commit `chore(specs): sync frontend tasks and finalize audit` (o `fix(frontend): ...` si hubo correcciones) y confirmar `git log --oneline` y `git status` limpio
    - _Verificado: pasada final sin ediciones de código — Gradle 24/24 con 0 warnings, `node --check` 42/42, 361 rutas exact-case, 0 `alert()`, 0 `showModal()` sin guarda, 34/34 endpoints, `node --test` 20/20_
    - _Requirements: 23.7, 23.8, 23.9, 23.10_

## Notes

- Las tareas con `*` son opcionales (pruebas de propiedad con `node:test`, fuera de `frontend/`).
- Si el backend o un MCP no están disponibles, se informa explícitamente y no se simulan salidas.
- No se ejecuta `git push` sin solicitud explícita.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7", "1.8", "1.9"] },
    { "id": 1, "tasks": ["1.10"] },
    { "id": 2, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6"] },
    { "id": 3, "tasks": ["2.7"] },
    { "id": 4, "tasks": ["3.1", "3.2", "3.3", "3.4"] },
    { "id": 5, "tasks": ["3.5", "3.6", "3.7"] },
    { "id": 6, "tasks": ["3.8", "3.9", "3.10", "3.11", "3.12"] },
    { "id": 7, "tasks": ["3.13"] },
    { "id": 8, "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "4.8", "4.9"] },
    { "id": 9, "tasks": ["4.10"] },
    { "id": 10, "tasks": ["5.1", "5.2", "5.3", "5.4"] },
    { "id": 11, "tasks": ["5.5"] },
    { "id": 12, "tasks": ["5.6"] },
    { "id": 13, "tasks": ["6.1"] },
    { "id": 14, "tasks": ["6.2"] },
    { "id": 15, "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 16, "tasks": ["7.6"] },
    { "id": 17, "tasks": ["7.7"] }
  ]
}
```
