package com.servicedesk.api.modules.dashboard.entity;

import com.servicedesk.api.modules.ticket.enums.TicketStatus;

/** Proyección de solo lectura sobre {@code tickets}: total por estado. */
public record TicketStatusCount(TicketStatus status, long total) {
}
