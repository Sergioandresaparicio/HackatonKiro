package com.servicedesk.api.modules.dashboard.mapper;

import com.servicedesk.api.modules.dashboard.dto.DashboardMetricsResponse;
import com.servicedesk.api.modules.dashboard.enums.DashboardScope;
import com.servicedesk.api.modules.dashboard.model.DashboardCounters;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;

public final class DashboardMapper {

    private DashboardMapper() {
    }

    /** En alcance ASSIGNED no existen tickets OPEN (aún sin técnico), por lo que {@code openTickets = 0}. */
    public static DashboardMetricsResponse toResponse(DashboardCounters counters, DashboardScope scope) {
        long open = scope == DashboardScope.ASSIGNED ? 0 : counters.get(TicketStatus.OPEN);
        return new DashboardMetricsResponse(counters.total(), open, counters.get(TicketStatus.ASSIGNED),
                counters.get(TicketStatus.IN_PROGRESS), counters.get(TicketStatus.RESOLVED),
                counters.get(TicketStatus.CLOSED));
    }
}
