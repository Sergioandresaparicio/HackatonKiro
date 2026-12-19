package com.servicedesk.api.modules.assignment.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TicketAssignRequest(@NotBlank @Size(max = 50) String technicianUsername) {
}
