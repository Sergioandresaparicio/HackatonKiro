package com.servicedesk.api.modules.ticket.enums;

import com.fasterxml.jackson.annotation.JsonCreator;

/**
 * Categoría de incidencia. Acepta alias en inglés y los normaliza al valor canónico en español
 * ({@code NETWORK→REDES}, {@code ACCESS→ACCESOS}, {@code OTHER→OTROS}).
 */
public enum TicketCategory {
    HARDWARE,
    SOFTWARE,
    REDES,
    ACCESOS,
    OTROS,
    NETWORK,
    ACCESS,
    OTHER;

    public TicketCategory canonical() {
        return switch (this) {
            case NETWORK -> REDES;
            case ACCESS -> ACCESOS;
            case OTHER -> OTROS;
            default -> this;
        };
    }

    @JsonCreator
    public static TicketCategory fromString(String value) {
        String normalized = EnumText.normalize(value);
        if (normalized == null) {
            return null;
        }
        for (TicketCategory category : values()) {
            if (category.name().equals(normalized)) {
                return category.canonical();
            }
        }
        throw new IllegalArgumentException("Categoría no soportada: " + value);
    }
}
