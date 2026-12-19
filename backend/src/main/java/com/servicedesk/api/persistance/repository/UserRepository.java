package com.servicedesk.api.persistance.repository;

import com.servicedesk.api.domain.dto.RegisterDto;
import com.servicedesk.api.domain.dto.UserCredentials;
import com.servicedesk.api.domain.dto.UserDto;
import com.servicedesk.api.domain.dto.UserPermissionsDto;
import com.servicedesk.api.domain.repository.UserDomainRepository;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.domain.service.FieldValidationException;
import com.servicedesk.api.domain.service.UserRoles;
import com.servicedesk.api.domain.service.ValidationPatterns;
import com.servicedesk.api.persistance.crud.PermissionCrudRepository;
import com.servicedesk.api.persistance.crud.RoleCrudRepository;
import com.servicedesk.api.persistance.crud.UserCrudRepository;
import com.servicedesk.api.persistance.crud.UserPermissionCrudRepository;
import com.servicedesk.api.persistance.crud.UserRoleCrudRepository;
import com.servicedesk.api.persistance.entity.PermissionEntity;
import com.servicedesk.api.persistance.entity.RoleEntity;
import com.servicedesk.api.persistance.entity.UserEntity;
import com.servicedesk.api.persistance.entity.UserPermissionEntity;
import com.servicedesk.api.persistance.entity.UserPermissionId;
import com.servicedesk.api.persistance.entity.UserRoleEntity;
import com.servicedesk.api.persistance.mapper.UserMapper;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Adaptador JPA del puerto {@link UserDomainRepository}. Aplica de forma uniforme
 * {@link ValidationPatterns#EMAIL_PATTERN} y {@link ValidationPatterns#PASSWORD_PATTERN}.
 */
@Repository
public class UserRepository implements UserDomainRepository {

    public static final String DEFAULT_TEMPORARY_PASSWORD = "Temporal123!";
    private static final String USERNAME_REGEX = "^[A-Za-z0-9._-]{3,50}$";

    private final UserCrudRepository users;
    private final UserRoleCrudRepository userRoles;
    private final UserPermissionCrudRepository userPermissions;
    private final RoleCrudRepository roles;
    private final PermissionCrudRepository permissions;
    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    public UserRepository(UserCrudRepository users, UserRoleCrudRepository userRoles,
                          UserPermissionCrudRepository userPermissions, RoleCrudRepository roles,
                          PermissionCrudRepository permissions, UserMapper userMapper,
                          PasswordEncoder passwordEncoder) {
        this.users = users;
        this.userRoles = userRoles;
        this.userPermissions = userPermissions;
        this.roles = roles;
        this.permissions = permissions;
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
    }

    // ------------------------------------------------------------------ altas

    @Override
    @Transactional
    public UserDto register(RegisterDto dto) {
        String username = dto.username().trim();
        String email = normalizeEmail(dto.email());
        Map<String, String> errors = new LinkedHashMap<>();
        validateUsername(username, errors);
        validateEmail(email, errors);
        validatePassword(dto.password(), "password", errors);
        throwIfAny(errors);
        assertAvailable(username, email);
        RoleEntity role = requireRole(UserRoles.USER);

        UserEntity entity = UserEntity.builder()
                .username(username)
                .email(email)
                .password(passwordEncoder.encode(dto.password()))
                .locked(false)
                .disabled(false)
                .mustChangePassword(false)
                .build();
        users.save(entity);
        userRoles.save(new UserRoleEntity(username, role.getName()));
        return toDto(entity);
    }

    @Override
    @Transactional
    public UserDto save(UserDto dto, String role, boolean mustChangePassword) {
        String username = dto.username() == null ? "" : dto.username().trim();
        String email = normalizeEmail(dto.email());
        Map<String, String> errors = new LinkedHashMap<>();
        validateUsername(username, errors);
        validateEmail(email, errors);
        validatePassword(dto.password(), "password", errors);
        throwIfAny(errors);
        assertAvailable(username, email);
        RoleEntity roleEntity = requireRole(role);
        List<PermissionEntity> extra = requirePermissions(dto.additionalPermissions());

        UserEntity entity = userMapper.toEntity(new UserDto(username, email, null, null, null, null, null, null, null));
        entity.setPassword(passwordEncoder.encode(dto.password()));
        entity.setLocked(Boolean.TRUE.equals(dto.locked()));
        entity.setDisabled(Boolean.TRUE.equals(dto.disabled()));
        entity.setMustChangePassword(mustChangePassword);
        users.save(entity);
        userRoles.save(new UserRoleEntity(username, roleEntity.getName()));
        extra.forEach(p -> userPermissions.save(new UserPermissionEntity(username, p.getName())));
        return toDto(entity);
    }

    // --------------------------------------------------------------- cambios

    @Override
    @Transactional
    public UserDto update(UserDto dto) {
        if (dto.username() == null || dto.username().isBlank()) {
            throw new FieldValidationException("username", "El nombre de usuario es obligatorio");
        }
        UserEntity entity = users.findForUpdate(dto.username().trim())
                .orElseThrow(() -> ApiErrors.notFound("Usuario no encontrado"));
        Map<String, String> errors = new LinkedHashMap<>();
        String email = null;
        if (dto.email() != null) {
            email = normalizeEmail(dto.email());
            validateEmail(email, errors);
        }
        boolean changePassword = dto.password() != null && !dto.password().isBlank();
        if (changePassword) {
            validatePassword(dto.password(), "password", errors);
        }
        throwIfAny(errors);

        if (email != null) {
            if (users.existsByEmailAndUsernameNot(email, entity.getUsername())) {
                throw ApiErrors.conflict("El correo ya está registrado por otro usuario");
            }
            entity.setEmail(email);
        }
        if (dto.locked() != null) {
            entity.setLocked(dto.locked());
        }
        if (dto.disabled() != null) {
            entity.setDisabled(dto.disabled());
        }
        if (dto.mustChangePassword() != null) {
            entity.setMustChangePassword(dto.mustChangePassword());
        }
        if (changePassword) {
            entity.setPassword(passwordEncoder.encode(dto.password()));
        }
        if (dto.role() != null) {
            replaceRole(entity.getUsername(), requireRole(dto.role()).getName());
        }
        if (dto.additionalPermissions() != null) {
            List<PermissionEntity> extra = requirePermissions(dto.additionalPermissions());
            userPermissions.deleteByUsername(entity.getUsername());
            extra.forEach(p -> userPermissions.save(new UserPermissionEntity(entity.getUsername(), p.getName())));
        }
        users.save(entity);
        return toDto(entity);
    }

    @Override
    @Transactional
    public void changeUserPassword(String username, String currentPassword, String newPassword) {
        UserEntity entity = users.findForUpdate(username)
                .orElseThrow(() -> ApiErrors.notFound("Usuario no encontrado"));
        if (currentPassword == null || !passwordEncoder.matches(currentPassword, entity.getPassword())) {
            throw new FieldValidationException("currentPassword", "La contraseña actual es incorrecta");
        }
        if (newPassword == null || newPassword.equals(currentPassword)) {
            throw new FieldValidationException("newPassword", "La nueva contraseña debe ser distinta a la actual");
        }
        Map<String, String> errors = new LinkedHashMap<>();
        validatePassword(newPassword, "newPassword", errors);
        throwIfAny(errors);
        entity.setPassword(passwordEncoder.encode(newPassword));
        entity.setMustChangePassword(false);
        users.save(entity);
    }

    @Override
    @Transactional
    public String adminResetPassword(String username, String temporaryPassword) {
        UserEntity entity = users.findForUpdate(username)
                .orElseThrow(() -> ApiErrors.notFound("Usuario no encontrado"));
        String password = temporaryPassword == null || temporaryPassword.isBlank()
                ? DEFAULT_TEMPORARY_PASSWORD
                : temporaryPassword;
        Map<String, String> errors = new LinkedHashMap<>();
        validatePassword(password, "temporaryPassword", errors);
        throwIfAny(errors);
        entity.setPassword(passwordEncoder.encode(password));
        entity.setMustChangePassword(true);
        entity.setLocked(false);
        users.save(entity);
        return password;
    }

    @Override
    @Transactional
    public UserDto assignRole(String username, String role) {
        UserEntity entity = users.findById(username)
                .orElseThrow(() -> ApiErrors.notFound("Usuario no encontrado"));
        replaceRole(username, requireRole(role).getName());
        return toDto(entity);
    }

    @Override
    @Transactional
    public UserPermissionsDto addPermission(String username, String permission) {
        requireUser(username);
        String name = permissions.findById(permission.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> ApiErrors.notFound("Permiso no encontrado"))
                .getName();
        if (!userPermissions.existsById(new UserPermissionId(username, name))) {
            userPermissions.save(new UserPermissionEntity(username, name));
        }
        return getPermissions(username);
    }

    @Override
    @Transactional
    public UserPermissionsDto removePermission(String username, String permission) {
        requireUser(username);
        UserPermissionId id = new UserPermissionId(username, permission.trim().toUpperCase(Locale.ROOT));
        if (!userPermissions.existsById(id)) {
            throw ApiErrors.notFound("El usuario no tiene ese permiso adicional");
        }
        userPermissions.deleteById(id);
        userPermissions.flush();
        return getPermissions(username);
    }

    @Override
    @Transactional
    public void delete(String username) {
        userPermissions.deleteByUsername(username);
        userRoles.deleteByUsername(username);
        users.deleteById(username);
        users.flush();
    }

    // -------------------------------------------------------------- lecturas

    @Override
    @Transactional(readOnly = true)
    public UserPermissionsDto getPermissions(String username) {
        requireUser(username);
        String role = userRoles.findByUsername(username).map(UserRoleEntity::getRole).orElse(null);
        Set<String> rolePermissions = rolePermissions(role);
        List<String> additional = additionalPermissions(username);
        Set<String> effective = new TreeSet<>(rolePermissions);
        effective.addAll(additional);
        return new UserPermissionsDto(username, role, List.copyOf(rolePermissions), additional, List.copyOf(effective));
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserDto> findAll() {
        return users.findAll().stream()
                .sorted((a, b) -> a.getUsername().compareToIgnoreCase(b.getUsername()))
                .map(this::toDto)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UserDto> findByUsername(String username) {
        return users.findById(username).map(this::toDto);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UserCredentials> loadUserByUsername(String identifier) {
        if (identifier == null || identifier.isBlank()) {
            return Optional.empty();
        }
        Optional<UserEntity> found = users.findById(identifier);
        if (found.isEmpty()) {
            found = users.findByEmail(identifier.trim().toLowerCase(Locale.ROOT));
        }
        return found.map(user -> {
            String role = userRoles.findByUsername(user.getUsername()).map(UserRoleEntity::getRole).orElse(null);
            Set<String> effective = new LinkedHashSet<>(rolePermissions(role));
            effective.addAll(additionalPermissions(user.getUsername()));
            return new UserCredentials(user.getUsername(), user.getPassword(),
                    Boolean.TRUE.equals(user.getLocked()), Boolean.TRUE.equals(user.getDisabled()),
                    Boolean.TRUE.equals(user.getMustChangePassword()), role, Set.copyOf(effective));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> findRole(String username) {
        return userRoles.findByUsername(username).map(UserRoleEntity::getRole);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean exists(String username) {
        return username != null && users.existsById(username);
    }

    // --------------------------------------------------------------- helpers

    private UserDto toDto(UserEntity entity) {
        String role = userRoles.findByUsername(entity.getUsername()).map(UserRoleEntity::getRole).orElse(null);
        return userMapper.toDto(entity, role, additionalPermissions(entity.getUsername()));
    }

    private void replaceRole(String username, String role) {
        Optional<UserRoleEntity> current = userRoles.findByUsername(username);
        if (current.isPresent() && current.get().getRole().equals(role)) {
            return;
        }
        userRoles.deleteByUsername(username);
        userRoles.save(new UserRoleEntity(username, role));
        userRoles.flush();
    }

    private Set<String> rolePermissions(String role) {
        if (role == null) {
            return Set.of();
        }
        Set<String> result = new TreeSet<>();
        roles.findById(role).ifPresent(r -> r.getPermissions().forEach(p -> result.add(p.getName())));
        return result;
    }

    private List<String> additionalPermissions(String username) {
        return userPermissions.findAllByUsernameOrderByPermissionAsc(username).stream()
                .map(UserPermissionEntity::getPermission)
                .toList();
    }

    private void requireUser(String username) {
        if (!users.existsById(username)) {
            throw ApiErrors.notFound("Usuario no encontrado");
        }
    }

    private RoleEntity requireRole(String role) {
        if (role == null || role.isBlank()) {
            throw new FieldValidationException("role", "El rol es obligatorio");
        }
        return roles.findById(role.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new FieldValidationException("role", "El rol '" + role + "' no existe"));
    }

    private List<PermissionEntity> requirePermissions(Collection<String> names) {
        if (names == null || names.isEmpty()) {
            return List.of();
        }
        Set<String> normalized = new TreeSet<>();
        names.forEach(n -> {
            if (n != null && !n.isBlank()) {
                normalized.add(n.trim().toUpperCase(Locale.ROOT));
            }
        });
        List<PermissionEntity> found = permissions.findAllById(normalized);
        if (found.size() != normalized.size()) {
            Set<String> missing = new TreeSet<>(normalized);
            found.forEach(p -> missing.remove(p.getName()));
            throw new FieldValidationException("additionalPermissions", "Permisos inexistentes: " + String.join(", ", missing));
        }
        return found;
    }

    private void assertAvailable(String username, String email) {
        if (users.existsById(username)) {
            throw ApiErrors.conflict("El nombre de usuario ya está registrado");
        }
        if (users.existsByEmail(email)) {
            throw ApiErrors.conflict("El correo ya está registrado");
        }
    }

    private static String normalizeEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    private static void validateUsername(String username, Map<String, String> errors) {
        if (username == null || !username.matches(USERNAME_REGEX)) {
            errors.put("username", "El usuario debe tener 3-50 caracteres (letras, números, '.', '_' o '-')");
        }
    }

    private static void validateEmail(String email, Map<String, String> errors) {
        if (!ValidationPatterns.isValidEmail(email)) {
            errors.put("email", ValidationPatterns.EMAIL_MESSAGE);
        }
    }

    private static void validatePassword(String password, String field, Map<String, String> errors) {
        if (!ValidationPatterns.isValidPassword(password)) {
            errors.put(field, ValidationPatterns.PASSWORD_MESSAGE);
        }
    }

    private static void throwIfAny(Map<String, String> errors) {
        if (!errors.isEmpty()) {
            throw new FieldValidationException(errors);
        }
    }
}
