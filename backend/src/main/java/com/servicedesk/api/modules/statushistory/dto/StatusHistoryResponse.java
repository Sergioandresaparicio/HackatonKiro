package com.servicedesk.api.modules.statushistory.dto;

import com.servicedesk.api.modules.statushistory.enums.StatusHistoryAction;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import java.time.LocalDateTime;

public record StatusHistoryResponse(
        Long id,
        Long ticketId,
        TicketStatus previousStatus,
        TicketStatus newStatus,
        String changedBy,
        StatusHistoryAction action,
        LocalDateTime changedAt) {
}
