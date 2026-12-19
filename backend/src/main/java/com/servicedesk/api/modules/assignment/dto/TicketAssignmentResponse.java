package com.servicedesk.api.modules.assignment.dto;

import com.servicedesk.api.modules.assignment.enums.AssignmentType;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import java.time.LocalDateTime;

public record TicketAssignmentResponse(
        Long id,
        Long ticketId,
        String previousTechnician,
        String newTechnician,
        String assignedBy,
        AssignmentType assignmentType,
        String justification,
        LocalDateTime assignedAt,
        TicketStatus status) {
}
