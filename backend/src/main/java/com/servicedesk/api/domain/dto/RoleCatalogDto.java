package com.servicedesk.api.domain.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.List;

public record RoleCatalogDto(@NotBlank String name, List<String> permissions) {
}
