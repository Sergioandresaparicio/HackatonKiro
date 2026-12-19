package com.servicedesk.api.modules.lifecycle.dto;

import jakarta.validation.constraints.Size;

/**
 * Petición de transición. Se envía {@code action} (ASSIGN, REASSIGN, START_PROGRESS, RESOLVE,
 * CONFIRM_CLOSE) o {@code status} de destino (ES/EN). {@code technicianUsername} es obligatorio
 * en ASSIGN/REASSIGN.
 */
public record StateTransitionRequest(
        @Size(max = 30) String action,
        @Size(max = 50) String technicianUsername,
        @Size(max = 30) String status) {
}
