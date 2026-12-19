package com.servicedesk.api.modules.ticket.dto;

import com.servicedesk.api.modules.ticket.enums.TicketCategory;
import com.servicedesk.api.modules.ticket.enums.TicketPriority;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import java.time.LocalDateTime;

public record TicketResponse(
        Long id,
        String title,
        String description,
        TicketCategory category,
        TicketPriority priority,
        TicketStatus status,
        String applicantUsername,
        String technicianUsername,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
