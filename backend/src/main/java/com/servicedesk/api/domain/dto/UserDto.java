package com.servicedesk.api.domain.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Representación de usuario. En altas y actualizaciones los campos {@code null} se interpretan
 * como "no enviado"; {@code password} es solo de escritura.
 */
public record UserDto(
        @Size(max = 50) String username,
        @Size(max = 200) String email,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) @Size(max = 120) String password,
        Boolean locked,
        Boolean disabled,
        Boolean mustChangePassword,
        @Size(max = 50) String role,
        List<String> roles,
        List<String> additionalPermissions) {
}
