package com.servicedesk.api.domain.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.dto.RegisterDto;
import com.servicedesk.api.domain.dto.UserDto;
import com.servicedesk.api.domain.dto.UserPermissionsDto;
import com.servicedesk.api.domain.repository.SecurityCatalogDomainRepository;
import com.servicedesk.api.domain.repository.UserDomainRepository;
import com.servicedesk.api.modules.technician.service.TechnicianProfileService;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso de gestión de usuarios con reglas de autorización condicionales. */
@Service
public class UserService {

    private final UserDomainRepository users;
    private final SecurityCatalogDomainRepository catalog;
    private final TechnicianProfileService technicianProfiles;

    public UserService(UserDomainRepository users, SecurityCatalogDomainRepository catalog,
                       TechnicianProfileService technicianProfiles) {
        this.users = users;
        this.catalog = catalog;
        this.technicianProfiles = technicianProfiles;
    }

    @Transactional
    public UserDto register(RegisterDto dto) {
        return users.register(dto);
    }

    @Transactional(readOnly = true)
    public List<UserDto> findAll() {
        return users.findAll();
    }

    @Transactional
    public UserDto create(UserDto dto, AuthenticatedUser actor) {
        String role = resolveRole(dto.role(), dto.roles(), false);
        if (role != null && !actor.hasAuthority(UserRoles.ROLE_ASSIGN)) {
            throw ApiErrors.forbidden("Asignar un rol requiere el permiso ROLE_ASSIGN");
        }
        if (dto.additionalPermissions() != null && !dto.additionalPermissions().isEmpty()
                && !actor.hasAuthority(UserRoles.PERMISSION_ASSIGN)) {
            throw ApiErrors.forbidden("Asignar permisos requiere el permiso PERMISSION_ASSIGN");
        }
        String effectiveRole = role == null ? UserRoles.USER : role;
        boolean mustChange = dto.mustChangePassword() == null || dto.mustChangePassword();
        UserDto created = users.save(dto, effectiveRole, mustChange);
        if (UserRoles.TECHNICIAN.equals(created.role())) {
            technicianProfiles.ensureProfile(created.username());
        }
        return created;
    }

    @Transactional
    public UserDto update(UserDto dto, AuthenticatedUser actor) {
        if ((dto.role() != null || dto.roles() != null) && !actor.hasAuthority(UserRoles.ROLE_ASSIGN)) {
            throw ApiErrors.forbidden("Cambiar el rol requiere el permiso ROLE_ASSIGN");
        }
        if (dto.additionalPermissions() != null && !actor.hasAuthority(UserRoles.PERMISSION_ASSIGN)) {
            throw ApiErrors.forbidden("Cambiar permisos requiere el permiso PERMISSION_ASSIGN");
        }
        String role = resolveRole(dto.role(), dto.roles(), true);
        UserDto normalized = new UserDto(dto.username(), dto.email(), dto.password(), dto.locked(), dto.disabled(),
                dto.mustChangePassword(), role, null, dto.additionalPermissions());
        UserDto updated = users.update(normalized);
        if (UserRoles.TECHNICIAN.equals(updated.role())) {
            technicianProfiles.ensureProfile(updated.username());
        }
        return updated;
    }

    @Transactional
    public UserDto assignRole(String username, String role) {
        UserDto updated = users.assignRole(username, role);
        if (UserRoles.TECHNICIAN.equals(updated.role())) {
            technicianProfiles.ensureProfile(updated.username());
        }
        return updated;
    }

    @Transactional
    public UserPermissionsDto addPermission(String username, String permission) {
        return users.addPermission(username, permission);
    }

    @Transactional
    public UserPermissionsDto removePermission(String username, String permission) {
        return users.removePermission(username, permission);
    }

    @Transactional(readOnly = true)
    public UserPermissionsDto permissions(String username) {
        return users.getPermissions(username);
    }

    @Transactional(readOnly = true)
    public List<String> permissionNames() {
        return catalog.findPermissionNames();
    }

    /**
     * Elimina primero el {@code TechnicianProfile} y luego el usuario. Si el usuario tiene
     * historial operativo (tickets o comentarios) la restricción de BD revierte todo y se responde 409.
     */
    @Transactional
    public void delete(String username, AuthenticatedUser actor) {
        if (!users.exists(username)) {
            throw ApiErrors.notFound("Usuario no encontrado");
        }
        if (actor.is(username)) {
            throw ApiErrors.conflict("No puedes eliminar tu propia cuenta");
        }
        technicianProfiles.deleteProfile(username);
        users.delete(username);
    }

    @Transactional
    public String resetPassword(String username, String temporaryPassword) {
        return users.adminResetPassword(username, temporaryPassword);
    }

    @Transactional
    public void changePassword(String username, String currentPassword, String newPassword) {
        users.changeUserPassword(username, currentPassword, newPassword);
    }

    /** Admite {@code role} o {@code roles} (máximo un elemento y coherente con {@code role}). */
    private static String resolveRole(String role, List<String> roles, boolean forbidEmptyList) {
        String single = role == null || role.isBlank() ? null : role.trim().toUpperCase(Locale.ROOT);
        if (roles != null) {
            if (roles.size() > 1) {
                throw new FieldValidationException("roles", "Cada usuario puede tener un solo rol");
            }
            if (roles.isEmpty()) {
                if (forbidEmptyList && single == null) {
                    throw new FieldValidationException("roles", "No se puede dejar a un usuario sin rol");
                }
                return single;
            }
            String fromList = roles.get(0) == null ? null : roles.get(0).trim().toUpperCase(Locale.ROOT);
            if (single != null && !single.equals(fromList)) {
                throw new FieldValidationException("roles", "'roles' debe coincidir con 'role'");
            }
            return fromList;
        }
        return single;
    }
}
