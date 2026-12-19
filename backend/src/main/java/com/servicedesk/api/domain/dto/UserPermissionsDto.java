package com.servicedesk.api.domain.dto;

import java.util.List;

public record UserPermissionsDto(
        String username,
        String role,
        List<String> rolePermissions,
        List<String> additionalPermissions,
        List<String> effectivePermissions) {
}
