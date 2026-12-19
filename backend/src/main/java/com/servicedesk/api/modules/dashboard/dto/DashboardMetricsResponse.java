package com.servicedesk.api.modules.dashboard.dto;

public record DashboardMetricsResponse(
        long totalTickets,
        long openTickets,
        long assignedTickets,
        long inProgressTickets,
        long resolvedTickets,
        long closedTickets) {
}
