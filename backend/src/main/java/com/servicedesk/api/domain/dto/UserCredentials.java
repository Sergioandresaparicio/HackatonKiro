package com.servicedesk.api.domain.dto;

import java.util.Set;

/** Datos de seguridad de un usuario cargados para autenticación (nunca se serializan). */
public record UserCredentials(
        String username,
        String passwordHash,
        boolean locked,
        boolean disabled,
        boolean mustChangePassword,
        String role,
        Set<String> effectivePermissions) {
}
