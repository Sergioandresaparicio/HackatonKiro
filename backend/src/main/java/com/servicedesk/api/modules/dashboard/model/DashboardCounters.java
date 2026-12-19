package com.servicedesk.api.modules.dashboard.model;

import com.servicedesk.api.modules.dashboard.entity.TicketStatusCount;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/** Acumulador de conteos por estado. */
public final class DashboardCounters {

    private final Map<TicketStatus, Long> counts = new EnumMap<>(TicketStatus.class);

    public static DashboardCounters of(List<TicketStatusCount> rows) {
        DashboardCounters counters = new DashboardCounters();
        rows.forEach(row -> counters.counts.merge(row.status(), row.total(), Long::sum));
        return counters;
    }

    public long get(TicketStatus status) {
        return counts.getOrDefault(status, 0L);
    }

    public long total() {
        return counts.values().stream().mapToLong(Long::longValue).sum();
    }
}
