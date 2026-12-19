package com.servicedesk.api.modules.ticket.enums;

import com.fasterxml.jackson.annotation.JsonCreator;

/**
 * Prioridad de incidencia. Acepta alias en inglés y los normaliza al valor canónico en español
 * ({@code LOW→BAJA}, {@code MEDIUM→MEDIA}, {@code HIGH→ALTA}, {@code CRITICAL}/{@code CRÍTICA→CRITICA}).
 */
public enum TicketPriority {
    BAJA,
    MEDIA,
    ALTA,
    CRITICA,
    LOW,
    MEDIUM,
    HIGH,
    CRITICAL;

    public TicketPriority canonical() {
        return switch (this) {
            case LOW -> BAJA;
            case MEDIUM -> MEDIA;
            case HIGH -> ALTA;
            case CRITICAL -> CRITICA;
            default -> this;
        };
    }

    @JsonCreator
    public static TicketPriority fromString(String value) {
        String normalized = EnumText.normalize(value);
        if (normalized == null) {
            return null;
        }
        for (TicketPriority priority : values()) {
            if (priority.name().equals(normalized)) {
                return priority.canonical();
            }
        }
        throw new IllegalArgumentException("Prioridad no soportada: " + value);
    }
}
