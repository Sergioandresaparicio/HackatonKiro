package com.servicedesk.api.modules.ticket.controller;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.modules.ticket.dto.TicketCreateRequest;
import com.servicedesk.api.modules.ticket.dto.TicketResponse;
import com.servicedesk.api.modules.ticket.dto.TicketUpdateRequest;
import com.servicedesk.api.modules.ticket.enums.TicketCategory;
import com.servicedesk.api.modules.ticket.enums.TicketPriority;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import com.servicedesk.api.modules.ticket.service.TicketService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tickets")
@Tag(name = "Tickets", description = "Creación, consulta y edición de incidencias")
public class TicketController {

    private final TicketService service;

    public TicketController(TicketService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('USER') or hasAuthority('TICKET_CREATE')")
    @Operation(summary = "Crea un ticket en estado OPEN")
    public TicketResponse create(@Valid @RequestBody TicketCreateRequest request, Authentication authentication) {
        return service.create(request, AuthenticatedUser.from(authentication));
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Lista los tickets del alcance del usuario con filtros opcionales (ES/EN)")
    public List<TicketResponse> list(@RequestParam(required = false) TicketStatus status,
                                     @RequestParam(required = false) TicketPriority priority,
                                     @RequestParam(required = false) TicketCategory category,
                                     Authentication authentication) {
        return service.list(status, priority, category, AuthenticatedUser.from(authentication));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Obtiene un ticket visible para el usuario")
    public TicketResponse get(@PathVariable Long id, Authentication authentication) {
        return service.get(id, AuthenticatedUser.from(authentication));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('USER') or hasAuthority('TICKET_UPDATE_OWN')")
    @Operation(summary = "Edita un ticket propio mientras esté OPEN y sin técnico")
    public TicketResponse update(@PathVariable Long id, @Valid @RequestBody TicketUpdateRequest request,
                                 Authentication authentication) {
        return service.update(id, request, AuthenticatedUser.from(authentication));
    }
}
