package com.servicedesk.api.modules.assignment.controller;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.modules.assignment.dto.TicketAssignRequest;
import com.servicedesk.api.modules.assignment.dto.TicketAssignmentResponse;
import com.servicedesk.api.modules.assignment.dto.TicketReassignRequest;
import com.servicedesk.api.modules.assignment.service.TicketAssignmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tickets")
@Tag(name = "Asignación", description = "Asignación y reasignación de tickets a técnicos")
public class TicketAssignmentController {

    private final TicketAssignmentService service;

    public TicketAssignmentController(TicketAssignmentService service) {
        this.service = service;
    }

    @RequestMapping(value = "/{ticketId}/assign", method = {RequestMethod.PUT, RequestMethod.PATCH})
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Asigna un ticket OPEN a un técnico")
    public TicketAssignmentResponse assign(@PathVariable Long ticketId, @Valid @RequestBody TicketAssignRequest request,
                                           Authentication authentication) {
        return service.assign(ticketId, request.technicianUsername(), AuthenticatedUser.from(authentication));
    }

    @PutMapping("/{ticketId}/reassign")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Reasigna un ticket ASSIGNED a otro técnico con justificación")
    public TicketAssignmentResponse reassign(@PathVariable Long ticketId,
                                             @Valid @RequestBody TicketReassignRequest request,
                                             Authentication authentication) {
        return service.reassign(ticketId, request.technicianUsername(), request.justification(),
                AuthenticatedUser.from(authentication));
    }
}
