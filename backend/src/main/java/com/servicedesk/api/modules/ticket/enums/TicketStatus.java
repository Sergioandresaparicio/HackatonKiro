package com.servicedesk.api.modules.ticket.enums;

import com.fasterxml.jackson.annotation.JsonCreator;

/** Estado del ciclo de vida. Acepta alias en español (ABIERTA, ASIGNADA, EN_PROCESO, RESUELTA, CERRADA). */
public enum TicketStatus {
    OPEN,
    ASSIGNED,
    IN_PROGRESS,
    RESOLVED,
    CLOSED;

    @JsonCreator
    public static TicketStatus fromString(String value) {
        String normalized = EnumText.normalize(value);
        if (normalized == null) {
            return null;
        }
        return switch (normalized) {
            case "OPEN", "ABIERTA", "ABIERTO" -> OPEN;
            case "ASSIGNED", "ASIGNADA", "ASIGNADO" -> ASSIGNED;
            case "IN_PROGRESS", "EN_PROCESO", "EN_PROGRESO" -> IN_PROGRESS;
            case "RESOLVED", "RESUELTA", "RESUELTO" -> RESOLVED;
            case "CLOSED", "CERRADA", "CERRADO" -> CLOSED;
            default -> throw new IllegalArgumentException("Estado no soportado: " + value);
        };
    }
}
