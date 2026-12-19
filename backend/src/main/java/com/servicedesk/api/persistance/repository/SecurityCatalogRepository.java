package com.servicedesk.api.persistance.repository;

import com.servicedesk.api.domain.dto.PermissionCatalogDto;
import com.servicedesk.api.domain.dto.RoleCatalogDto;
import com.servicedesk.api.domain.repository.SecurityCatalogDomainRepository;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.domain.service.FieldValidationException;
import com.servicedesk.api.persistance.crud.PermissionCrudRepository;
import com.servicedesk.api.persistance.crud.RoleCrudRepository;
import com.servicedesk.api.persistance.entity.PermissionEntity;
import com.servicedesk.api.persistance.entity.RoleEntity;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class SecurityCatalogRepository implements SecurityCatalogDomainRepository {

    private final RoleCrudRepository roles;
    private final PermissionCrudRepository permissions;

    public SecurityCatalogRepository(RoleCrudRepository roles, PermissionCrudRepository permissions) {
        this.roles = roles;
        this.permissions = permissions;
    }

    @Override
    @Transactional(readOnly = true)
    public List<RoleCatalogDto> findAllRoles() {
        return roles.findAllByOrderByNameAsc().stream().map(SecurityCatalogRepository::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PermissionCatalogDto> findAllPermissions() {
        return permissions.findAllByOrderByNameAsc().stream()
                .map(p -> new PermissionCatalogDto(p.getName()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> findPermissionNames() {
        return permissions.findAllByOrderByNameAsc().stream().map(PermissionEntity::getName).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public boolean roleExists(String role) {
        return roles.existsById(role);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean permissionExists(String permission) {
        return permissions.existsById(permission);
    }

    @Override
    @Transactional
    public RoleCatalogDto createRole(String name, Collection<String> permissionNames) {
        if (roles.existsById(name)) {
            throw ApiErrors.conflict("El rol '" + name + "' ya existe");
        }
        RoleEntity role = new RoleEntity(name);
        role.getPermissions().addAll(requirePermissions(permissionNames));
        return toDto(roles.save(role));
    }

    @Override
    @Transactional
    public PermissionCatalogDto createPermission(String name) {
        if (permissions.existsById(name)) {
            throw ApiErrors.conflict("El permiso '" + name + "' ya existe");
        }
        return new PermissionCatalogDto(permissions.save(new PermissionEntity(name)).getName());
    }

    @Override
    @Transactional
    public RoleCatalogDto addPermissionToRole(String role, String permission) {
        RoleEntity entity = requireRole(role);
        PermissionEntity perm = requirePermission(permission);
        if (entity.getPermissions().stream().noneMatch(p -> p.getName().equals(perm.getName()))) {
            entity.getPermissions().add(perm);
        }
        return toDto(roles.save(entity));
    }

    @Override
    @Transactional
    public RoleCatalogDto removePermissionFromRole(String role, String permission) {
        RoleEntity entity = requireRole(role);
        PermissionEntity perm = requirePermission(permission);
        boolean removed = entity.getPermissions().removeIf(p -> p.getName().equals(perm.getName()));
        if (!removed) {
            throw ApiErrors.notFound("El rol no tiene ese permiso");
        }
        return toDto(roles.save(entity));
    }

    @Override
    @Transactional
    public void ensurePermission(String name) {
        if (!permissions.existsById(name)) {
            permissions.save(new PermissionEntity(name));
        }
    }

    @Override
    @Transactional
    public void ensureRole(String name, Collection<String> permissionNames) {
        RoleEntity role = roles.findById(name).orElseGet(() -> new RoleEntity(name));
        Set<String> current = new TreeSet<>();
        role.getPermissions().forEach(p -> current.add(p.getName()));
        for (PermissionEntity perm : requirePermissions(permissionNames)) {
            if (!current.contains(perm.getName())) {
                role.getPermissions().add(perm);
            }
        }
        roles.save(role);
    }

    private RoleEntity requireRole(String role) {
        return roles.findById(role).orElseThrow(() -> ApiErrors.notFound("Rol no encontrado"));
    }

    private PermissionEntity requirePermission(String permission) {
        return permissions.findById(permission).orElseThrow(() -> ApiErrors.notFound("Permiso no encontrado"));
    }

    private List<PermissionEntity> requirePermissions(Collection<String> names) {
        if (names == null || names.isEmpty()) {
            return List.of();
        }
        Set<String> unique = new TreeSet<>(names);
        List<PermissionEntity> found = permissions.findAllById(unique);
        if (found.size() != unique.size()) {
            Set<String> missing = new TreeSet<>(unique);
            found.forEach(p -> missing.remove(p.getName()));
            throw new FieldValidationException("permissions", "Permisos inexistentes: " + String.join(", ", missing));
        }
        return found;
    }

    private static RoleCatalogDto toDto(RoleEntity role) {
        return new RoleCatalogDto(role.getName(),
                role.getPermissions().stream().map(PermissionEntity::getName).sorted().toList());
    }
}
