package com.servicedesk.api.domain.dto;

import jakarta.validation.constraints.NotBlank;

public record UserRoleDto(@NotBlank String username, @NotBlank String role) {
}
