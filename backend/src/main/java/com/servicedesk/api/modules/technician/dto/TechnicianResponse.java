package com.servicedesk.api.modules.technician.dto;

import com.servicedesk.api.modules.technician.enums.TechnicianAvailabilityStatus;
import java.time.LocalDateTime;

public record TechnicianResponse(
        String username,
        String specialty,
        TechnicianAvailabilityStatus availabilityStatus,
        int activeTicketsCount,
        LocalDateTime lastAssignedAt) {
}
