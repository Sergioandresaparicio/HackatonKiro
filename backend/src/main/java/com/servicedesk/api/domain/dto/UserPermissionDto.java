package com.servicedesk.api.domain.dto;

import jakarta.validation.constraints.NotBlank;

public record UserPermissionDto(@NotBlank String username, @NotBlank String permission) {
}
