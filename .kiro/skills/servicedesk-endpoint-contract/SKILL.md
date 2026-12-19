---
name: servicedesk-endpoint-contract
description: Flujo para crear o modificar un endpoint REST de Service Desk de punta a punta (DTO record con Bean Validation, servicio transaccional, @PreAuthorize, OpenAPI, servicio JS en frontend/Scripts/services, Web Component con escapeHtml y errores inline, y prueba de integración). Actívala cuando el usuario pida añadir, cambiar o exponer un endpoint, un DTO o un contrato API-UI.
---

# Service Desk — Contrato de endpoint de punta a punta

Sigue estos pasos en orden. No marques el trabajo como terminado hasta completar el paso 8.

## 1. Ubicar el módulo

- Tickets y operación → `backend/src/main/java/com/servicedesk/api/modules/<modulo>/`
  (`assignment`, `comment`, `dashboard`, `lifecycle`, `statushistory`, `technician`, `ticket`).
- Usuarios, auth y catálogo RBAC → `domain/` (dto, repository puerto, service),
  `persistance/` (crud, entity, mapper, repository adaptador) y `web/controller/`.

## 2. DTO como `record` con Bean Validation

```java
public record TicketCreateRequest(
        @NotBlank @Size(min = 5, max = 150) String title,
        @NotBlank @Size(min = 10, max = 2000) String description,
        @NotNull TicketCategory category,
        @NotNull TicketPriority priority) {}
```

- Respuesta también como `record`; nunca expongas entidades JPA.
- Contraseñas solo escritura (`@JsonProperty(access = WRITE_ONLY)`).
- Emails/contraseñas: usa `ValidationPatterns.EMAIL_PATTERN` y `PASSWORD_PATTERN`.

## 3. Servicio transaccional

- `@Transactional` en el método de caso de uso; `readOnly = true` en lecturas.
- Bloquea con `findForUpdate(id)` (`PESSIMISTIC_WRITE`) si cambias estado del ticket.
- Auditoría (`StatusHistoryService.record`, `AssignmentLogService.record`) con `Propagation.MANDATORY`.
- Errores con `ResponseStatusException` y el código correcto: `400`, `403`, `404`, `409`.
- Mapea a DTO dentro del servicio (`open-in-view=false`).

## 4. Controlador

- `@PreAuthorize` explícito (`hasRole('ADMIN')`, `hasAuthority('X')`, `isAuthenticated()`).
- `@Valid @RequestBody`; `@ResponseStatus(HttpStatus.CREATED)` en altas.
- `@Operation(summary = ...)` y `@Tag` para OpenAPI; el esquema `bearerAuth` es global.
- Si la ruta es pública, actualiza `SecurityConfig` **y** `security-and-api-rules.md`
  (solo login/registro/Swagger pueden ser públicos).

## 5. Servicio JS del frontend

- Archivo en `frontend/Scripts/services/<recurso>.service.js`.
- Usa `apiRequest()` de `../config/http-client.js`; nunca `fetch` directo con token manual.

```js
import { apiRequest } from "../config/http-client.js";

export function createTicket(payload) {
  return apiRequest("/api/tickets", { method: "POST", body: payload });
}

export function getTicketComments(ticketId) {
  return apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}/comments`);
}
```

- **Todo** cambio de endpoint (alta, baja, ruta, método o DTO) se refleja en el
  `frontend/Scripts/services/*.service.js` correspondiente **y** en la matriz de 34 endpoints de
  `.kiro/specs/static-frontend-web-components/design.md` (sección "Servicios y matriz de endpoints").
- `encodeURIComponent()` obligatorio en todo parámetro de ruta (`username`, `name`, `role`,
  `permission`, `id`, `ticketId`).
- Manejo de errores en la UI a partir de `ApiError { status, message, fieldErrors }`:

| Estado | Comportamiento |
|---|---|
| `400` | `fieldErrors` bajo cada `[data-error-for="campo"]` + aviso general inline |
| `401` | `http-client.js` ejecuta `sessionStorage.clear()` y redirige a `./index.html` (logout automático) |
| `403` | aviso inline con `payload.message` o `MESSAGES.errors.byStatus[403]` |
| `404` | aviso inline; en modales, el diálogo permanece abierto |
| `409` | aviso inline con el conflicto de estado o unicidad; el diálogo permanece abierto |

## 6. Web Component

- Consume el servicio, muestra `loading`/`empty`/`error` con botón *Reintentar*.
- Toda interpolación en `innerHTML` pasa por `escapeHtml()`.
- Errores en zona inline `role="alert"`; `error.fieldErrors` por campo. Sin `alert()`.
- Diálogos: `if (!dialog.open) dialog.showModal()`.
- Ver la skill `webcomponent-shadow-ui`.

## 7. Prueba de integración

- Añade o amplía un caso `CP-xx` en
  `backend/src/test/java/com/servicedesk/api/ServiceDeskApplicationTests.java` usando los helpers
  HTTP (`HttpClient` + `ObjectMapper`) contra `local.server.port`.
- Cubre camino feliz y al menos un rechazo (`400`/`403`/`409`).

## 8. Verificación y specs

```powershell
cd backend; .\gradlew.bat clean test     # 0 warnings, 100% verde
Get-ChildItem ..\frontend\Scripts -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
```

```bash
(cd backend && ./gradlew clean test)
find frontend/Scripts -name '*.js' -exec node --check {} \;
grep -rn '/api/' frontend/Scripts/services/   # contrastar con la matriz de 34 endpoints
```

- Actualiza el contrato en `.kiro/specs/<spec>/design.md` y marca `[x]` en `tasks.md` solo lo verificado.
- Si cambió el número de endpoints, actualiza el conteo (34) en README y en la skill `servicedesk-full-audit`.
