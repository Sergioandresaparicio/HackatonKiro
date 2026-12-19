package com.servicedesk.api.web.controller;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.dto.PermissionCatalogDto;
import com.servicedesk.api.domain.dto.RoleCatalogDto;
import com.servicedesk.api.domain.service.SecurityCatalogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@Tag(name = "Catálogo RBAC", description = "Roles, permisos y su vinculación")
public class SecurityCatalogController {

    private final SecurityCatalogService service;

    public SecurityCatalogController(SecurityCatalogService service) {
        this.service = service;
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAuthority('ROLE_MANAGE')")
    @Operation(summary = "Lista roles con sus permisos")
    public List<RoleCatalogDto> roles() {
        return service.roles();
    }

    @PostMapping("/roles")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('ROLE_MANAGE')")
    @Operation(summary = "Crea un rol (PERMISSION_MANAGE si incluye permisos)")
    public RoleCatalogDto createRole(@Valid @RequestBody RoleCatalogDto dto, Authentication authentication) {
        return service.createRole(dto, AuthenticatedUser.from(authentication));
    }

    @GetMapping("/permissions")
    @PreAuthorize("hasAuthority('PERMISSION_MANAGE')")
    @Operation(summary = "Lista el catálogo de permisos")
    public List<PermissionCatalogDto> permissions() {
        return service.permissions();
    }

    @PostMapping("/permissions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERMISSION_MANAGE')")
    @Operation(summary = "Crea un permiso")
    public PermissionCatalogDto createPermission(@Valid @RequestBody PermissionCatalogDto dto) {
        return service.createPermission(dto);
    }

    @PutMapping("/roles/{role}/permissions/{permission}")
    @PreAuthorize("hasAuthority('ROLE_MANAGE') and hasAuthority('PERMISSION_MANAGE')")
    @Operation(summary = "Vincula un permiso a un rol")
    public RoleCatalogDto addPermission(@PathVariable String role, @PathVariable String permission) {
        return service.addPermissionToRole(role, permission);
    }

    @DeleteMapping("/roles/{role}/permissions/{permission}")
    @PreAuthorize("hasAuthority('ROLE_MANAGE') and hasAuthority('PERMISSION_MANAGE')")
    @Operation(summary = "Desvincula un permiso de un rol (protege permisos base de ADMIN)")
    public RoleCatalogDto removePermission(@PathVariable String role, @PathVariable String permission) {
        return service.removePermissionFromRole(role, permission);
    }
}
