package com.servicedesk.api.modules.ticket.mapper;

import com.servicedesk.api.modules.ticket.dto.TicketResponse;
import com.servicedesk.api.modules.ticket.entity.Ticket;

public final class TicketMapper {

    private TicketMapper() {
    }

    public static TicketResponse toResponse(Ticket ticket) {
        return new TicketResponse(ticket.getId(), ticket.getTitle(), ticket.getDescription(),
                ticket.getCategory().canonical(), ticket.getPriority().canonical(), ticket.getStatus(),
                ticket.getApplicantUsername(), ticket.getTechnicianUsername(),
                ticket.getCreatedAt(), ticket.getUpdatedAt());
    }
}
