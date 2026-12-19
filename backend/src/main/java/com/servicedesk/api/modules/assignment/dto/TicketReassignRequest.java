package com.servicedesk.api.modules.assignment.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TicketReassignRequest(
        @NotBlank @Size(max = 50) String technicianUsername,
        @NotBlank @Size(max = 300) String justification) {
}
