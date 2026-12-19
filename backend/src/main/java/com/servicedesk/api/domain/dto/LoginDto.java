package com.servicedesk.api.domain.dto;

import java.util.Locale;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Credenciales de inicio de sesión. Se acepta {@code identifier}, {@code username} o
 * {@code email}; no se valida la complejidad de la contraseña antes de autenticar.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class LoginDto {

    private String identifier;
    private String username;
    private String email;
    private String password;

    /** Prioriza identifier → username (conserva mayúsculas) → email (minúsculas). */
    public String getIdentifier() {
        if (identifier != null && !identifier.isBlank()) {
            return identifier.trim();
        }
        if (username != null && !username.isBlank()) {
            return username.trim();
        }
        if (email != null && !email.isBlank()) {
            return email.trim().toLowerCase(Locale.ROOT);
        }
        return null;
    }
}
