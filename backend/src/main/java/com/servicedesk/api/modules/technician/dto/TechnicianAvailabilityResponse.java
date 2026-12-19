package com.servicedesk.api.modules.technician.dto;

public record TechnicianAvailabilityResponse(String username, String specialty, int activeTicketsCount) {
}
