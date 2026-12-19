package com.servicedesk.api.modules.technician.dto;

import com.servicedesk.api.modules.technician.enums.TechnicianAvailabilityStatus;
import jakarta.validation.constraints.Size;

public record TechnicianProfileUpdateRequest(
        TechnicianAvailabilityStatus availabilityStatus,
        @Size(max = 100) String specialty) {
}
