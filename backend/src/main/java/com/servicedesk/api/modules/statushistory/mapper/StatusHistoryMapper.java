package com.servicedesk.api.modules.statushistory.mapper;

import com.servicedesk.api.modules.statushistory.dto.StatusHistoryResponse;
import com.servicedesk.api.modules.statushistory.entity.StatusHistory;

public final class StatusHistoryMapper {

    private StatusHistoryMapper() {
    }

    public static StatusHistoryResponse toResponse(StatusHistory history) {
        return new StatusHistoryResponse(history.getId(), history.getTicket().getId(),
                history.getPreviousStatus(), history.getNewStatus(), history.getChangedBy(),
                history.getAction(), history.getChangedAt());
    }
}
