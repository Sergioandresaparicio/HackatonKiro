package com.servicedesk.api.domain.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.dto.PermissionCatalogDto;
import com.servicedesk.api.domain.dto.RoleCatalogDto;
import com.servicedesk.api.domain.repository.SecurityCatalogDomainRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SecurityCatalogService {

    private final SecurityCatalogDomainRepository catalog;

    public SecurityCatalogService(SecurityCatalogDomainRepository catalog) {
        this.catalog = catalog;
    }

    @Transactional(readOnly = true)
    public List<RoleCatalogDto> roles() {
        return catalog.findAllRoles();
    }

    @Transactional(readOnly = true)
    public List<PermissionCatalogDto> permissions() {
        return catalog.findAllPermissions();
    }

    @Transactional
    public RoleCatalogDto createRole(RoleCatalogDto dto, AuthenticatedUser actor) {
        String name = normalize(dto.name(), "name");
        List<String> permissions = new ArrayList<>();
        if (dto.permissions() != null) {
            for (String permission : dto.permissions()) {
                permissions.add(normalize(permission, "permissions"));
            }
        }
        if (!permissions.isEmpty() && !actor.hasAuthority(UserRoles.PERMISSION_MANAGE)) {
            throw ApiErrors.forbidden("Asignar permisos a un rol requiere PERMISSION_MANAGE");
        }
        return catalog.createRole(name, permissions);
    }

    @Transactional
    public PermissionCatalogDto createPermission(PermissionCatalogDto dto) {
        return catalog.createPermission(normalize(dto.name(), "name"));
    }

    @Transactional
    public RoleCatalogDto addPermissionToRole(String role, String permission) {
        return catalog.addPermissionToRole(normalize(role, "role"), normalize(permission, "permission"));
    }

    @Transactional
    public RoleCatalogDto removePermissionFromRole(String role, String permission) {
        String roleName = normalize(role, "role");
        String permissionName = normalize(permission, "permission");
        if (UserRoles.ADMIN.equals(roleName) && UserRoles.ALL_PERMISSIONS.contains(permissionName)) {
            throw ApiErrors.conflict("No se pueden retirar permisos base del rol ADMIN");
        }
        return catalog.removePermissionFromRole(roleName, permissionName);
    }

    /** Valida {@code [A-Za-z][A-Za-z0-9_]{0,49}} y devuelve el nombre en mayúsculas. */
    static String normalize(String value, String field) {
        String trimmed = value == null ? "" : value.trim();
        if (!ValidationPatterns.CATALOG_NAME_PATTERN.matcher(trimmed).matches()) {
            throw new FieldValidationException(field,
                    "Debe iniciar con letra y usar solo letras, números o '_' (1-50 caracteres)");
        }
        return trimmed.toUpperCase(Locale.ROOT);
    }
}
