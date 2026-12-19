package com.servicedesk.api.modules.statushistory.controller;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.modules.statushistory.dto.StatusHistoryResponse;
import com.servicedesk.api.modules.statushistory.service.StatusHistoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tickets/{ticketId}/history")
@Tag(name = "Historial", description = "Historial inmutable de estados del ticket")
public class StatusHistoryController {

    private final StatusHistoryService service;

    public StatusHistoryController(StatusHistoryService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Historial cronológico del ticket")
    public List<StatusHistoryResponse> list(@PathVariable Long ticketId, Authentication authentication) {
        return service.list(ticketId, AuthenticatedUser.from(authentication));
    }
}
