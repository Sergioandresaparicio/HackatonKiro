package com.servicedesk.api.domain.repository;

import com.servicedesk.api.domain.dto.PermissionCatalogDto;
import com.servicedesk.api.domain.dto.RoleCatalogDto;
import java.util.Collection;
import java.util.List;

/** Puerto de dominio del catálogo dinámico de roles y permisos. */
public interface SecurityCatalogDomainRepository {

    List<RoleCatalogDto> findAllRoles();

    List<PermissionCatalogDto> findAllPermissions();

    List<String> findPermissionNames();

    boolean roleExists(String role);

    boolean permissionExists(String permission);

    RoleCatalogDto createRole(String name, Collection<String> permissions);

    PermissionCatalogDto createPermission(String name);

    RoleCatalogDto addPermissionToRole(String role, String permission);

    RoleCatalogDto removePermissionFromRole(String role, String permission);

    /** Crea el permiso si no existe (idempotente). */
    void ensurePermission(String name);

    /** Crea el rol si no existe y le añade los permisos faltantes (idempotente). */
    void ensureRole(String name, Collection<String> permissions);
}
