package com.servicedesk.api.modules.assignment.mapper;

import com.servicedesk.api.modules.assignment.dto.TicketAssignmentResponse;
import com.servicedesk.api.modules.assignment.entity.TicketAssignmentLog;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;

public final class AssignmentMapper {

    private AssignmentMapper() {
    }

    public static TicketAssignmentResponse toResponse(TicketAssignmentLog log, TicketStatus status) {
        return new TicketAssignmentResponse(log.getId(), log.getTicket().getId(), log.getPreviousTechnician(),
                log.getNewTechnician(), log.getAssignedBy(), log.getAssignmentType(), log.getJustification(),
                log.getAssignedAt(), status);
    }
}
