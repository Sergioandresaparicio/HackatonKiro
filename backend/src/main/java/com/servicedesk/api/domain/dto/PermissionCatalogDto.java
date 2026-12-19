package com.servicedesk.api.domain.dto;

import jakarta.validation.constraints.NotBlank;

public record PermissionCatalogDto(@NotBlank String name) {
}
