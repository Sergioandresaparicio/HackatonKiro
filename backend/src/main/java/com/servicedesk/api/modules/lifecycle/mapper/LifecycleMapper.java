package com.servicedesk.api.modules.lifecycle.mapper;

import com.servicedesk.api.modules.lifecycle.dto.StateTransitionResponse;
import com.servicedesk.api.modules.lifecycle.enums.TransitionAction;
import com.servicedesk.api.modules.statushistory.entity.StatusHistory;
import com.servicedesk.api.modules.ticket.entity.Ticket;

public final class LifecycleMapper {

    private LifecycleMapper() {
    }

    public static StateTransitionResponse toResponse(Ticket ticket, TransitionAction action, StatusHistory history) {
        return new StateTransitionResponse(ticket.getId(), action, history.getPreviousStatus(),
                history.getNewStatus(), ticket.getTechnicianUsername(), history.getChangedBy(),
                history.getChangedAt());
    }
}
