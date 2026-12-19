package com.servicedesk.api.modules.ticket.dto;

import com.servicedesk.api.modules.ticket.enums.TicketCategory;
import com.servicedesk.api.modules.ticket.enums.TicketPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TicketCreateRequest(
        @NotBlank @Size(min = 5, max = 150) String title,
        @NotBlank @Size(min = 10, max = 2000) String description,
        @NotNull TicketCategory category,
        @NotNull TicketPriority priority) {
}
