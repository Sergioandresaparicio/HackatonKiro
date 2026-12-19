package com.servicedesk.api.modules.lifecycle.dto;

import com.servicedesk.api.modules.lifecycle.enums.TransitionAction;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import java.time.LocalDateTime;

public record StateTransitionResponse(
        Long ticketId,
        TransitionAction action,
        TicketStatus previousStatus,
        TicketStatus newStatus,
        String technicianUsername,
        String changedBy,
        LocalDateTime changedAt) {
}
