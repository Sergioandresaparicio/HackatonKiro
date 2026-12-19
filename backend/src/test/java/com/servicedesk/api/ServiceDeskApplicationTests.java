package com.servicedesk.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/**
 * Pruebas de integración de punta a punta (CP-01 a CP-22) contra el servidor embebido real
 * con H2 en modo PostgreSQL.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ServiceDeskApplicationTests {

    private static final String ADMIN = "superadmin";
    private static final String ADMIN_PASSWORD = "SuperAdmin123!";
    private static final String PASSWORD = "Clave123!";
    private static final AtomicInteger SEQUENCE = new AtomicInteger();

    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper json = JsonMapper.builder().build();

    @Value("${local.server.port}")
    private int port;

    // ------------------------------------------------------------------ CP-01 a CP-04

    @Test
    @DisplayName("CP-01 Swagger/OpenAPI expone el contrato de Service Desk")
    void cp01OpenApiIsPublic() {
        Response response = call("GET", "/v3/api-docs", null, null);
        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body().path("info").path("title").asString()).contains("Service Desk API");
        assertThat(response.body().path("paths").has("/api/tickets/{ticketId}/transitions")).isTrue();
        assertThat(response.body().path("components").path("securitySchemes").has("bearerAuth")).isTrue();
    }

    @Test
    @DisplayName("CP-02 Bootstrap crea superadmin con todos los permisos")
    void cp02BootstrapAdminCanLogin() {
        Response login = call("POST", "/api/auth/login", null, Map.of("username", ADMIN, "password", ADMIN_PASSWORD));
        assertThat(login.status()).isEqualTo(200);
        assertThat(login.body().path("username").asString()).isEqualTo(ADMIN);
        assertThat(login.body().path("mustChangePassword").asBoolean()).isFalse();
        String token = login.body().path("token").asString();

        Response me = call("GET", "/api/auth/me", token, null);
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.body().path("role").asString()).isEqualTo("ADMIN");
        assertThat(me.body().path("effectivePermissions").size()).isEqualTo(20);
    }

    @Test
    @DisplayName("CP-03 Registro público USER (201), duplicado (409) y validación (400)")
    void cp03RegisterUser() {
        String username = unique("reg");
        Response created = register(username, username + "@servicedesk.test", PASSWORD);
        assertThat(created.status()).isEqualTo(201);
        assertThat(created.body().path("role").asString()).isEqualTo("USER");
        assertThat(created.body().path("message").asString()).isNotBlank();

        Response duplicated = register(unique("dup"), username + "@servicedesk.test", PASSWORD);
        assertThat(duplicated.status()).isEqualTo(409);

        Response weak = register(unique("weak"), unique("weak") + "@servicedesk.test", "sinmayus1");
        assertThat(weak.status()).isEqualTo(400);
        assertThat(weak.body().path("errors").has("password")).isTrue();

        Response noDigitAllowed = register(unique("nd"), unique("nd") + "@servicedesk.test", "Clave!");
        assertThat(noDigitAllowed.status()).isEqualTo(201);
    }

    @Test
    @DisplayName("CP-04 Login JWT por correo (200) y rechazo sin token (401)")
    void cp04LoginAndRejectWithoutToken() {
        String username = unique("login");
        register(username, username + "@servicedesk.test", PASSWORD);

        Response byEmail = call("POST", "/api/auth/login", null,
                Map.of("email", username.toUpperCase() + "@SERVICEDESK.TEST", "password", PASSWORD));
        assertThat(byEmail.status()).isEqualTo(200);
        assertThat(byEmail.body().path("username").asString()).isEqualTo(username);
        assertThat(byEmail.body().path("token").asString()).isNotBlank();

        Response wrong = call("POST", "/api/auth/login", null, Map.of("username", username, "password", "x"));
        assertThat(wrong.status()).isEqualTo(401);

        Response empty = call("POST", "/api/auth/login", null, Map.of("username", username, "password", ""));
        assertThat(empty.status()).isEqualTo(400);

        Response anonymous = call("GET", "/api/tickets", null, null);
        assertThat(anonymous.status()).isEqualTo(401);
        assertThat(anonymous.body().path("status").asInt()).isEqualTo(401);
    }

    // ------------------------------------------------------------------ CP-05 a CP-10

    @Test
    @DisplayName("CP-05 Creación de ticket OPEN (201) con historial CREATION y validación (400)")
    void cp05CreateTicket() {
        String user = createUser("USER");
        String token = login(user);

        Response created = call("POST", "/api/tickets", token, ticketBody("Impresora sin conexión", "REDES", "HIGH"));
        assertThat(created.status()).isEqualTo(201);
        assertThat(created.body().path("status").asString()).isEqualTo("OPEN");
        assertThat(created.body().path("category").asString()).isEqualTo("REDES");
        assertThat(created.body().path("priority").asString()).isEqualTo("ALTA");
        assertThat(created.body().path("applicantUsername").asString()).isEqualTo(user);
        assertThat(created.body().path("technicianUsername").isNull()).isTrue();

        long id = created.body().path("id").asLong();
        Response history = call("GET", "/api/tickets/" + id + "/history", token, null);
        assertThat(history.status()).isEqualTo(200);
        assertThat(history.body().get(0).path("action").asString()).isEqualTo("CREATION");
        assertThat(history.body().get(0).path("previousStatus").isNull()).isTrue();

        Response invalid = call("POST", "/api/tickets", token, ticketBody("Mal", "SOFTWARE", "BAJA"));
        assertThat(invalid.status()).isEqualTo(400);
        assertThat(invalid.body().path("errors").has("title")).isTrue();
    }

    @Test
    @DisplayName("CP-06 Lectura aislada: otro solicitante recibe 403")
    void cp06TicketIsolation() {
        long id = createTicket(login(createUser("USER")));
        String intruder = login(createUser("USER"));

        assertThat(call("GET", "/api/tickets/" + id, intruder, null).status()).isEqualTo(403);
        assertThat(call("GET", "/api/tickets", intruder, null).body().size()).isZero();
        assertThat(call("GET", "/api/tickets/999999", intruder, null).status()).isEqualTo(404);
    }

    @Test
    @DisplayName("CP-07 Asignación denegada a USER (403)")
    void cp07AssignDeniedToUser() {
        String userToken = login(createUser("USER"));
        long id = createTicket(userToken);
        String tech = createUser("TECHNICIAN");

        Response response = call("PUT", "/api/tickets/" + id + "/assign", userToken,
                Map.of("technicianUsername", tech));
        assertThat(response.status()).isEqualTo(403);
    }

    @Test
    @DisplayName("CP-08 Asignación por ADMIN (200, ASSIGNED, log INITIAL)")
    void cp08AdminAssigns() {
        String userToken = login(createUser("USER"));
        long id = createTicket(userToken);
        String tech = createUser("TECHNICIAN");
        String admin = adminToken();

        Response assigned = call("PUT", "/api/tickets/" + id + "/assign", admin, Map.of("technicianUsername", tech));
        assertThat(assigned.status()).isEqualTo(200);
        assertThat(assigned.body().path("status").asString()).isEqualTo("ASSIGNED");
        assertThat(assigned.body().path("assignmentType").asString()).isEqualTo("INITIAL");
        assertThat(assigned.body().path("previousTechnician").isNull()).isTrue();
        assertThat(assigned.body().path("newTechnician").asString()).isEqualTo(tech);

        Response again = call("PATCH", "/api/tickets/" + id + "/assign", admin, Map.of("technicianUsername", tech));
        assertThat(again.status()).isEqualTo(400);

        long other = createTicket(userToken);
        String notTech = createUser("USER");
        assertThat(call("PUT", "/api/tickets/" + other + "/assign", admin, Map.of("technicianUsername", notTech))
                .status()).isEqualTo(403);

        String tech2 = createUser("TECHNICIAN");
        Response reassigned = call("PUT", "/api/tickets/" + id + "/reassign", admin,
                Map.of("technicianUsername", tech2, "justification", "Mayor experiencia en redes"));
        assertThat(reassigned.status()).isEqualTo(200);
        assertThat(reassigned.body().path("assignmentType").asString()).isEqualTo("REASSIGNMENT");
        assertThat(reassigned.body().path("previousTechnician").asString()).isEqualTo(tech);
        assertThat(call("PUT", "/api/tickets/" + id + "/reassign", admin,
                Map.of("technicianUsername", tech2, "justification", "Repetido")).status()).isEqualTo(400);
    }

    @Test
    @DisplayName("CP-09 Edición denegada a técnico (403) y a solicitante tras asignar (409)")
    void cp09EditRules() {
        String applicant = createUser("USER");
        String applicantToken = login(applicant);
        long id = createTicket(applicantToken);

        Response edited = call("PUT", "/api/tickets/" + id, applicantToken,
                ticketBody("Impresora sin conexión editada", "HARDWARE", "MEDIA"));
        assertThat(edited.status()).isEqualTo(200);
        assertThat(edited.body().path("category").asString()).isEqualTo("HARDWARE");

        String tech = createUser("TECHNICIAN");
        assign(id, tech);
        Response byTech = call("PUT", "/api/tickets/" + id, login(tech), ticketBody("Edición técnica", "OTROS", "BAJA"));
        assertThat(byTech.status()).isEqualTo(403);

        Response afterAssign = call("PUT", "/api/tickets/" + id, applicantToken,
                ticketBody("Edición tardía del ticket", "OTROS", "BAJA"));
        assertThat(afterAssign.status()).isEqualTo(409);
    }

    @Test
    @DisplayName("CP-10 Transición inválida ASSIGNED → RESOLVED (409)")
    void cp10InvalidTransition() {
        long id = createTicket(login(createUser("USER")));
        String tech = createUser("TECHNICIAN");
        assign(id, tech);

        Response response = call("POST", "/api/tickets/" + id + "/transitions", login(tech), Map.of("status", "RESOLVED"));
        assertThat(response.status()).isEqualTo(409);

        Response badAction = call("POST", "/api/tickets/" + id + "/transitions", login(tech), Map.of("action", "FLY"));
        assertThat(badAction.status()).isEqualTo(400);

        Response outsider = call("POST", "/api/tickets/" + id + "/transitions", login(createUser("TECHNICIAN")),
                Map.of("action", "START_PROGRESS"));
        assertThat(outsider.status()).isEqualTo(403);
    }

    // ------------------------------------------------------------------ CP-11 a CP-16

    @Test
    @DisplayName("CP-11 Ciclo completo ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED con historial")
    void cp11FullLifecycle() {
        String applicant = createUser("USER");
        String applicantToken = login(applicant);
        long id = createTicket(applicantToken);
        String tech = createUser("TECHNICIAN");
        String techToken = login(tech);
        assign(id, tech);

        Response start = call("POST", "/api/tickets/" + id + "/transitions", techToken, Map.of("action", "START_PROGRESS"));
        assertThat(start.status()).isEqualTo(200);
        assertThat(start.body().path("newStatus").asString()).isEqualTo("IN_PROGRESS");

        Response resolve = call("PATCH", "/api/tickets/" + id + "/status", techToken, Map.of("status", "RESUELTA"));
        assertThat(resolve.status()).isEqualTo(200);
        assertThat(resolve.body().path("newStatus").asString()).isEqualTo("RESOLVED");

        Response closeByTech = call("POST", "/api/tickets/" + id + "/transitions", techToken,
                Map.of("action", "CONFIRM_CLOSE"));
        assertThat(closeByTech.status()).isEqualTo(403);

        Response close = call("POST", "/api/tickets/" + id + "/transitions", applicantToken,
                Map.of("action", "CONFIRM_CLOSE"));
        assertThat(close.status()).isEqualTo(200);
        assertThat(close.body().path("newStatus").asString()).isEqualTo("CLOSED");

        Response history = call("GET", "/api/tickets/" + id + "/history", applicantToken, null);
        assertThat(history.body().size()).isGreaterThanOrEqualTo(3);
        List<String> actions = new ArrayList<>();
        history.body().forEach(node -> actions.add(node.path("action").asString()));
        assertThat(actions).containsExactly("CREATION", "ASSIGNMENT", "STATUS_TRANSITION", "STATUS_TRANSITION", "CLOSURE");
    }

    @Test
    @DisplayName("CP-12 Comentarios PUBLIC/INTERNAL y rechazo en CLOSED (400)")
    void cp12Comments() {
        String applicantToken = login(createUser("USER"));
        long id = createTicket(applicantToken);
        String tech = createUser("TECHNICIAN");
        String techToken = login(tech);
        assign(id, tech);

        assertThat(call("POST", "/api/tickets/" + id + "/comments", applicantToken,
                Map.of("content", "Sigue sin funcionar")).status()).isEqualTo(201);
        assertThat(call("POST", "/api/tickets/" + id + "/comments", techToken,
                Map.of("content", "Revisar switch del piso 3", "visibility", "INTERNAL")).status()).isEqualTo(201);
        assertThat(call("POST", "/api/tickets/" + id + "/comments", applicantToken,
                Map.of("content", "Nota interna", "visibility", "INTERNAL")).status()).isEqualTo(403);

        assertThat(call("GET", "/api/tickets/" + id + "/comments", applicantToken, null).body().size()).isEqualTo(1);
        assertThat(call("GET", "/api/tickets/" + id + "/comments", techToken, null).body().size()).isEqualTo(2);
        assertThat(call("GET", "/api/tickets/" + id + "/comments", login(createUser("USER")), null).status())
                .isEqualTo(403);

        transition(id, techToken, "START_PROGRESS");
        transition(id, techToken, "RESOLVE");
        transition(id, applicantToken, "CONFIRM_CLOSE");

        Response closed = call("POST", "/api/tickets/" + id + "/comments", applicantToken, Map.of("content", "Gracias"));
        assertThat(closed.status()).isEqualTo(400);
    }

    @Test
    @DisplayName("CP-13 Métricas globales en /api/reports/summary y /api/dashboard/stats")
    void cp13DashboardMetrics() {
        String userToken = login(createUser("USER"));
        createTicket(userToken);
        createTicket(userToken);
        String admin = adminToken();

        Response summary = call("GET", "/api/reports/summary", admin, null);
        Response stats = call("GET", "/api/dashboard/stats", admin, null);
        assertThat(summary.status()).isEqualTo(200);
        assertThat(stats.status()).isEqualTo(200);
        assertThat(summary.body().path("totalTickets").asLong()).isGreaterThanOrEqualTo(2);
        assertThat(stats.body().path("totalTickets").asLong()).isEqualTo(summary.body().path("totalTickets").asLong());

        Response own = call("GET", "/api/dashboard/stats", userToken, null);
        assertThat(own.body().path("totalTickets").asLong()).isEqualTo(2);
        assertThat(own.body().path("openTickets").asLong()).isEqualTo(2);
    }

    @Test
    @DisplayName("CP-14 Métricas de técnico solo de asignados con openTickets = 0")
    void cp14TechnicianMetrics() {
        long id = createTicket(login(createUser("USER")));
        String tech = createUser("TECHNICIAN");
        assign(id, tech);

        Response stats = call("GET", "/api/dashboard/stats", login(tech), null);
        assertThat(stats.status()).isEqualTo(200);
        assertThat(stats.body().path("totalTickets").asLong()).isEqualTo(1);
        assertThat(stats.body().path("assignedTickets").asLong()).isEqualTo(1);
        assertThat(stats.body().path("openTickets").asLong()).isZero();
    }

    @Test
    @DisplayName("CP-15 Directorio de técnicos en /api/technicians y /api/users/technicians")
    void cp15TechnicianDirectory() {
        String tech = createUser("TECHNICIAN");
        String admin = adminToken();

        Response primary = call("GET", "/api/technicians", admin, null);
        Response alias = call("GET", "/api/users/technicians", admin, null);
        assertThat(primary.status()).isEqualTo(200);
        assertThat(alias.status()).isEqualTo(200);
        assertThat(usernames(primary.body())).contains(tech);
        assertThat(usernames(alias.body())).isEqualTo(usernames(primary.body()));

        assertThat(call("GET", "/api/technicians", login(createUser("USER")), null).status()).isEqualTo(403);
    }

    @Test
    @DisplayName("CP-16 JWT inválido es rechazado con 401 JSON")
    void cp16InvalidJwtRejected() {
        Response response = call("GET", "/api/tickets", "eyJhbGciOiJIUzI1NiJ9.invalid.signature", null);
        assertThat(response.status()).isEqualTo(401);
        assertThat(response.body().path("message").asString()).contains("Token");

        // Un error interno (ruta inexistente) con JWT válido conserva su estado real y no se vuelve 401.
        assertThat(call("GET", "/api/tickets/1/unknown-route", adminToken(), null).status()).isEqualTo(404);
        assertThat(call("GET", "/api/tickets/1/unknown-route", null, null).status()).isEqualTo(401);
    }

    // ------------------------------------------------------------------ CP-17 a CP-22

    @Test
    @DisplayName("CP-17 PATCH /api/technicians/{username} y GET /api/technicians/available")
    void cp17TechnicianProfile() {
        String admin = adminToken();
        String busy = createUser("TECHNICIAN");
        String free = createUser("TECHNICIAN");

        Response patched = call("PATCH", "/api/technicians/" + busy, admin,
                Map.of("availabilityStatus", "BUSY", "specialty", "Redes"));
        assertThat(patched.status()).isEqualTo(200);
        assertThat(patched.body().path("availabilityStatus").asString()).isEqualTo("BUSY");
        assertThat(patched.body().path("specialty").asString()).isEqualTo("Redes");

        call("PATCH", "/api/technicians/" + free, admin, Map.of("specialty", "Hardware"));
        Response available = call("GET", "/api/technicians/available", admin, null);
        assertThat(available.status()).isEqualTo(200);
        assertThat(usernames(available.body())).contains(free).doesNotContain(busy);
        int previous = -1;
        for (JsonNode node : available.body()) {
            assertThat(node.path("activeTicketsCount").asInt()).isGreaterThanOrEqualTo(previous);
            previous = node.path("activeTicketsCount").asInt();
        }
        assertThat(call("PATCH", "/api/technicians/" + createUser("USER"), admin, Map.of("specialty", "X")).status())
                .isEqualTo(404);
    }

    @Test
    @DisplayName("CP-18 Catálogo: POST permissions/roles y PUT/DELETE rol-permiso")
    void cp18SecurityCatalog() {
        String admin = adminToken();
        String permission = "AUDIT_EXPORT_" + SEQUENCE.incrementAndGet();
        String role = "AUDITOR_" + SEQUENCE.incrementAndGet();

        Response perm = call("POST", "/api/permissions", admin, Map.of("name", permission.toLowerCase()));
        assertThat(perm.status()).isEqualTo(201);
        assertThat(perm.body().path("name").asString()).isEqualTo(permission);
        assertThat(call("POST", "/api/permissions", admin, Map.of("name", permission)).status()).isEqualTo(409);
        assertThat(call("POST", "/api/permissions", admin, Map.of("name", "1-invalid")).status()).isEqualTo(400);

        Response created = call("POST", "/api/roles", admin, Map.of("name", role, "permissions", List.of("REPORT_READ")));
        assertThat(created.status()).isEqualTo(201);

        Response linked = call("PUT", "/api/roles/" + role + "/permissions/" + permission, admin, null);
        assertThat(linked.status()).isEqualTo(200);
        assertThat(linked.body().path("permissions").toString()).contains(permission, "REPORT_READ");

        Response unlinked = call("DELETE", "/api/roles/" + role + "/permissions/" + permission, admin, null);
        assertThat(unlinked.status()).isEqualTo(200);
        assertThat(unlinked.body().path("permissions").toString()).doesNotContain(permission);

        assertThat(call("DELETE", "/api/roles/ADMIN/permissions/USER_READ", admin, null).status()).isEqualTo(409);
        assertThat(call("GET", "/api/roles", admin, null).body().toString()).contains(role);
        assertThat(call("GET", "/api/roles", login(createUser("USER")), null).status()).isEqualTo(403);
    }

    @Test
    @DisplayName("CP-19 PUT /api/user/update, reset-password y change-password")
    void cp19UserUpdateAndPasswords() {
        String admin = adminToken();
        String user = createUser("USER");

        Response updated = call("PUT", "/api/user/update", admin,
                Map.of("username", user, "email", user + "@nuevo.test", "locked", true));
        assertThat(updated.status()).isEqualTo(200);
        assertThat(updated.body().path("email").asString()).isEqualTo(user + "@nuevo.test");
        assertThat(updated.body().path("locked").asBoolean()).isTrue();
        assertThat(updated.body().path("role").asString()).isEqualTo("USER");
        assertThat(updated.body().has("password")).isFalse();
        assertThat(call("POST", "/api/auth/login", null, Map.of("username", user, "password", PASSWORD)).status())
                .isEqualTo(401);

        assertThat(call("PUT", "/api/user/update", admin, Map.of("username", user, "roles", List.of())).status())
                .isEqualTo(400);
        assertThat(call("PUT", "/api/user/update", admin, Map.of("username", user, "email", "malo")).status())
                .isEqualTo(400);

        Response reset = call("POST", "/api/user/" + user + "/reset-password", admin, null);
        assertThat(reset.status()).isEqualTo(200);
        assertThat(reset.body().path("temporaryPassword").asString()).isEqualTo("Temporal123!");
        assertThat(reset.body().path("mustChangePassword").asBoolean()).isTrue();

        Response login = call("POST", "/api/auth/login", null, Map.of("username", user, "password", "Temporal123!"));
        assertThat(login.status()).isEqualTo(200);
        assertThat(login.body().path("mustChangePassword").asBoolean()).isTrue();
        String token = login.body().path("token").asString();

        assertThat(call("POST", "/api/auth/change-password", token,
                Map.of("currentPassword", "Temporal123!", "newPassword", "Temporal123!")).status()).isEqualTo(400);
        assertThat(call("POST", "/api/auth/change-password", token,
                Map.of("currentPassword", "Incorrecta1!", "newPassword", "NuevaClave#")).status()).isEqualTo(400);
        assertThat(call("POST", "/api/auth/change-password", token,
                Map.of("currentPassword", "Temporal123!", "newPassword", "NuevaClave#")).status()).isEqualTo(200);

        Response relogin = call("POST", "/api/auth/login", null, Map.of("username", user, "password", "NuevaClave#"));
        assertThat(relogin.status()).isEqualTo(200);
        assertThat(relogin.body().path("mustChangePassword").asBoolean()).isFalse();
    }

    @Test
    @DisplayName("CP-20 DELETE /api/user/delete/{name} de técnico con TechnicianProfile")
    void cp20DeleteTechnician() {
        String admin = adminToken();
        String tech = createUser("TECHNICIAN");
        assertThat(usernames(call("GET", "/api/technicians", admin, null).body())).contains(tech);

        Response deleted = call("DELETE", "/api/user/delete/" + tech, admin, null);
        assertThat(deleted.status()).isEqualTo(200);
        assertThat(usernames(call("GET", "/api/technicians", admin, null).body())).doesNotContain(tech);
        assertThat(call("DELETE", "/api/user/delete/" + tech, admin, null).status()).isEqualTo(404);

        String applicant = createUser("USER");
        createTicket(login(applicant));
        assertThat(call("DELETE", "/api/user/delete/" + applicant, admin, null).status()).isEqualTo(409);
        assertThat(call("GET", "/api/user/" + applicant + "/permissions", admin, null).status()).isEqualTo(200);
    }

    @Test
    @DisplayName("CP-21 activeTicketsCount 0 → 1 → 0 al asignar y resolver")
    void cp21ActiveTicketsCount() {
        String admin = adminToken();
        long id = createTicket(login(createUser("USER")));
        String tech = createUser("TECHNICIAN");
        String techToken = login(tech);

        assertThat(activeCount(admin, tech)).isZero();
        Response viaTransition = call("POST", "/api/tickets/" + id + "/transitions", admin,
                Map.of("action", "ASSIGN", "technicianUsername", tech));
        assertThat(viaTransition.status()).isEqualTo(200);
        assertThat(activeCount(admin, tech)).isEqualTo(1);

        transition(id, techToken, "START_PROGRESS");
        assertThat(activeCount(admin, tech)).isEqualTo(1);
        transition(id, techToken, "RESOLVE");
        assertThat(activeCount(admin, tech)).isZero();
    }

    @Test
    @DisplayName("CP-22 Login con mayúsculas, filtros ES/EN, 401 JSON y rol personalizado granular")
    void cp22MixedCaseFiltersAndCustomRole() {
        String admin = adminToken();
        String mixed = "Ana" + SEQUENCE.incrementAndGet() + "Ops";
        assertThat(call("POST", "/api/user/add", admin, Map.of("username", mixed, "email", mixed + "@servicedesk.test",
                "password", PASSWORD, "role", "USER", "mustChangePassword", false)).status()).isEqualTo(201);
        Response mixedLogin = call("POST", "/api/auth/login", null, Map.of("username", mixed, "password", PASSWORD));
        assertThat(mixedLogin.status()).isEqualTo(200);
        assertThat(mixedLogin.body().path("username").asString()).isEqualTo(mixed);
        String token = mixedLogin.body().path("token").asString();

        call("POST", "/api/tickets", token, ticketBody("Sin acceso a la VPN", "NETWORK", "HIGH"));
        call("POST", "/api/tickets", token, ticketBody("Monitor parpadea", "HARDWARE", "LOW"));

        Response english = call("GET", "/api/tickets?category=NETWORK&priority=HIGH", token, null);
        Response spanish = call("GET", "/api/tickets?category=REDES&priority=ALTA", token, null);
        assertThat(english.status()).isEqualTo(200);
        assertThat(english.body().size()).isEqualTo(1);
        assertThat(spanish.body().size()).isEqualTo(1);
        assertThat(english.body().get(0).path("category").asString()).isEqualTo("REDES");
        assertThat(call("GET", "/api/tickets?status=ABIERTA", token, null).body().size()).isEqualTo(2);
        assertThat(call("GET", "/api/tickets?priority=URGENTE", token, null).status()).isEqualTo(400);

        Response noToken = call("GET", "/api/dashboard/stats", null, null);
        Response badToken = call("GET", "/api/dashboard/stats", "abc.def.ghi", null);
        assertThat(noToken.status()).isEqualTo(401);
        assertThat(badToken.status()).isEqualTo(401);
        assertThat(noToken.body().path("error").asString()).isEqualTo("Unauthorized");

        String role = "SUPERVISOR_" + SEQUENCE.incrementAndGet();
        assertThat(call("POST", "/api/roles", admin,
                Map.of("name", role, "permissions", List.of("TICKET_READ_ALL", "REPORT_READ"))).status()).isEqualTo(201);
        String supervisor = unique("sup");
        call("POST", "/api/user/add", admin, Map.of("username", supervisor, "email", supervisor + "@servicedesk.test",
                "password", PASSWORD, "role", role));
        String supervisorToken = login(supervisor);

        Response all = call("GET", "/api/tickets", supervisorToken, null);
        assertThat(all.status()).isEqualTo(200);
        assertThat(all.body().size()).isGreaterThanOrEqualTo(2);
        long anyId = all.body().get(0).path("id").asLong();
        assertThat(call("GET", "/api/tickets/" + anyId, supervisorToken, null).status()).isEqualTo(200);
        assertThat(call("GET", "/api/reports/summary", supervisorToken, null).status()).isEqualTo(200);
        assertThat(call("POST", "/api/tickets", supervisorToken, ticketBody("Intento sin permiso", "OTROS", "BAJA"))
                .status()).isEqualTo(403);

        String bare = "BARE_" + SEQUENCE.incrementAndGet();
        call("POST", "/api/roles", admin, Map.of("name", bare));
        String nobody = unique("nob");
        call("POST", "/api/user/add", admin, Map.of("username", nobody, "email", nobody + "@servicedesk.test",
                "password", PASSWORD, "role", bare));
        assertThat(call("GET", "/api/dashboard/stats", login(nobody), null).status()).isEqualTo(403);
    }

    // ------------------------------------------------------------------ helpers

    private record Response(int status, JsonNode body) {
    }

    private Response call(String method, String path, String token, Object body) {
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .header("Accept", "application/json");
            if (token != null) {
                builder.header("Authorization", "Bearer " + token);
            }
            if (body != null) {
                builder.header("Content-Type", "application/json")
                        .method(method, HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            } else {
                builder.method(method, HttpRequest.BodyPublishers.noBody());
            }
            HttpResponse<String> response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            String raw = response.body();
            JsonNode node = raw == null || raw.isBlank() ? json.nullNode() : json.readTree(raw);
            return new Response(response.statusCode(), node);
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(ex);
        }
    }

    private static String unique(String prefix) {
        return prefix + SEQUENCE.incrementAndGet() + "_" + System.nanoTime() % 100000;
    }

    private Response register(String username, String email, String password) {
        return call("POST", "/api/auth/register", null, Map.of("username", username, "email", email, "password", password));
    }

    private String adminToken() {
        return login(ADMIN, ADMIN_PASSWORD);
    }

    private String login(String username) {
        return login(username, PASSWORD);
    }

    private String login(String username, String password) {
        Response response = call("POST", "/api/auth/login", null, Map.of("username", username, "password", password));
        assertThat(response.status()).as("login de %s", username).isEqualTo(200);
        return response.body().path("token").asString();
    }

    private String createUser(String role) {
        String username = unique(role.toLowerCase());
        Response response = call("POST", "/api/user/add", adminToken(), Map.of("username", username,
                "email", username + "@servicedesk.test", "password", PASSWORD, "role", role,
                "mustChangePassword", false));
        assertThat(response.status()).as("alta de %s", username).isEqualTo(201);
        return username;
    }

    private static Map<String, Object> ticketBody(String title, String category, String priority) {
        return Map.of("title", title, "description", "Descripción detallada de la incidencia reportada",
                "category", category, "priority", priority);
    }

    private long createTicket(String token) {
        Response response = call("POST", "/api/tickets", token, ticketBody("Equipo no enciende", "HARDWARE", "MEDIA"));
        assertThat(response.status()).isEqualTo(201);
        return response.body().path("id").asLong();
    }

    private void assign(long ticketId, String technician) {
        Response response = call("PUT", "/api/tickets/" + ticketId + "/assign", adminToken(),
                Map.of("technicianUsername", technician));
        assertThat(response.status()).isEqualTo(200);
    }

    private void transition(long ticketId, String token, String action) {
        Response response = call("POST", "/api/tickets/" + ticketId + "/transitions", token, Map.of("action", action));
        assertThat(response.status()).as("transición %s", action).isEqualTo(200);
    }

    private int activeCount(String adminToken, String technician) {
        for (JsonNode node : call("GET", "/api/technicians", adminToken, null).body()) {
            if (technician.equals(node.path("username").asString())) {
                return node.path("activeTicketsCount").asInt();
            }
        }
        throw new IllegalStateException("Técnico no encontrado: " + technician);
    }

    private static List<String> usernames(JsonNode array) {
        List<String> result = new ArrayList<>();
        array.forEach(node -> result.add(node.path("username").asString()));
        return result;
    }
}
