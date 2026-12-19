package com.servicedesk.api.modules.dashboard.controller;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.modules.dashboard.dto.DashboardMetricsResponse;
import com.servicedesk.api.modules.dashboard.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "Métricas", description = "Indicadores de tickets según alcance")
public class DashboardController {

    private final DashboardService service;

    public DashboardController(DashboardService service) {
        this.service = service;
    }

    @GetMapping({"/api/dashboard/stats", "/api/reports/summary"})
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Conteo de tickets por estado (global, asignados o propios)")
    public DashboardMetricsResponse stats(Authentication authentication) {
        return service.metrics(AuthenticatedUser.from(authentication));
    }
}
