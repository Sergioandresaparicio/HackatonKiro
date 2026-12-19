package com.servicedesk.api.domain.dto;

import jakarta.validation.constraints.Size;

/** Cuerpo opcional de {@code POST /api/user/{username}/reset-password}. */
public record ResetPassword(@Size(max = 120) String temporaryPassword) {
}
