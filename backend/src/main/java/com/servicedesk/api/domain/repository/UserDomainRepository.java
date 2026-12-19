package com.servicedesk.api.domain.repository;

import com.servicedesk.api.domain.dto.RegisterDto;
import com.servicedesk.api.domain.dto.UserCredentials;
import com.servicedesk.api.domain.dto.UserDto;
import com.servicedesk.api.domain.dto.UserPermissionsDto;
import java.util.List;
import java.util.Optional;

/** Puerto de dominio para usuarios, su rol único y sus permisos adicionales. */
public interface UserDomainRepository {

    UserDto register(RegisterDto dto);

    UserDto save(UserDto dto, String role, boolean mustChangePassword);

    UserDto update(UserDto dto);

    void changeUserPassword(String username, String currentPassword, String newPassword);

    String adminResetPassword(String username, String temporaryPassword);

    UserDto assignRole(String username, String role);

    UserPermissionsDto addPermission(String username, String permission);

    UserPermissionsDto removePermission(String username, String permission);

    UserPermissionsDto getPermissions(String username);

    List<UserDto> findAll();

    Optional<UserDto> findByUsername(String username);

    Optional<UserCredentials> loadUserByUsername(String identifier);

    Optional<String> findRole(String username);

    boolean exists(String username);

    void delete(String username);
}
