---
inclusion: always
---

# Service Desk — Stack técnico

## Backend (`backend/`)

- **Java 21 LTS** con toolchain de Gradle (`java.toolchain.languageVersion = 21`).
- **Spring Boot `4.1.1`** (plugin `org.springframework.boot` 4.1.1 + `io.spring.dependency-management` 1.1.7):
  - `spring-boot-starter-webmvc`
  - `spring-boot-starter-data-jpa` (Hibernate 7)
  - `spring-boot-starter-security` (Spring Security 7, `@EnableMethodSecurity`)
  - `spring-boot-starter-validation` (Bean Validation / Hibernate Validator)
  - `spring-boot-devtools` (`developmentOnly`)
- **JWT:** `com.auth0:java-jwt:4.3.0` (HMAC256, issuer `servicedesk-api`).
- **Contraseñas:** `BCryptPasswordEncoder`.
- **Mapeo:** MapStruct `1.5.5.Final` (+ `mapstruct-processor`, `lombok-mapstruct-binding`) y Lombok.
- **OpenAPI:** `org.springdoc:springdoc-openapi-starter-webmvc-ui:3.1.1` (Swagger UI en `/swagger-ui.html`).
- **JSON:** Jackson 3 (`tools.jackson.*`) autoconfigurado por Spring Boot 4; las anotaciones siguen
  en `com.fasterxml.jackson.annotation`.
- **Base de datos:** PostgreSQL 14+ (puerto `5432`, BD `servicedesk`) en perfil `dev`;
  H2 en memoria (`MODE=PostgreSQL`) en perfil `test`.
- **Build:** Gradle Wrapper (`gradlew`, `gradlew.bat`). Compilación con `-Xlint:all` y **0 warnings**.
- **Puerto HTTP:** `8051`.

### Convenciones backend

- DTO de entrada como `record` con Bean Validation; respuestas como `record`.
- Lógica transaccional en servicios (`@Transactional`); controladores delgados con `@PreAuthorize`.
- Los registros de auditoría (`StatusHistory`, `TicketAssignmentLog`) se escriben con
  `Propagation.MANDATORY` dentro de la transacción del caso de uso.
- `spring.jpa.open-in-view=false`: los mapeos a DTO se hacen dentro del servicio.
- Errores con `ResponseStatusException` traducidos por `ApiExceptionHandler` a JSON
  `{ status, error, message, path, timestamp, errors? }`.

## Frontend (`frontend/`)

- HTML5 semántico, 12 páginas estáticas, servidas por HTTP local en el puerto `5500`
  (nunca `file://`).
- CSS3 con tokens: `stylesheet/tokens.css` (variables `--sd-*`), `base.css`, `main.css` (`@import` ordenados)
  y hojas por componente en `stylesheet/components/`.
- Vanilla JS ES6+ con ES Modules nativos, **sin bundler** ni dependencias npm.
- Web Components con Shadow DOM (prefijo `sd-`), estilos inyectados con `attachStyles(root, css)`.
- Fetch API a través de `Scripts/config/http-client.js`.
- Sesión en `sessionStorage`: `authToken`, `userRole`, `username`, `currentUser`.

## Verificación

- Backend: `.\gradlew.bat clean test` (Windows) o `./gradlew clean test`.
- Frontend: `node --check` sobre cada `.js` de `frontend/Scripts/` y verificación exact-case de rutas.
