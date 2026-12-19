package com.servicedesk.api.modules.lifecycle.controller;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.modules.lifecycle.dto.StateTransitionRequest;
import com.servicedesk.api.modules.lifecycle.dto.StateTransitionResponse;
import com.servicedesk.api.modules.lifecycle.service.TicketLifecycleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tickets/{ticketId}")
@Tag(name = "Ciclo de vida", description = "Transiciones OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED")
public class TicketLifecycleController {

    private final TicketLifecycleService service;

    public TicketLifecycleController(TicketLifecycleService service) {
        this.service = service;
    }

    @PostMapping("/transitions")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Aplica una transición por acción o por estado de destino")
    public StateTransitionResponse transition(@PathVariable Long ticketId,
                                              @Valid @RequestBody StateTransitionRequest request,
                                              Authentication authentication) {
        return service.transition(ticketId, request, AuthenticatedUser.from(authentication));
    }

    @PatchMapping("/status")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Alias de /transitions para cambio de estado")
    public StateTransitionResponse status(@PathVariable Long ticketId,
                                          @Valid @RequestBody StateTransitionRequest request,
                                          Authentication authentication) {
        return service.transition(ticketId, request, AuthenticatedUser.from(authentication));
    }
}
