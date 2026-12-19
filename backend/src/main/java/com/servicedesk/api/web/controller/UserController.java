package com.servicedesk.api.web.controller;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.dto.ResetPassword;
import com.servicedesk.api.domain.dto.UserDto;
import com.servicedesk.api.domain.dto.UserPermissionDto;
import com.servicedesk.api.domain.dto.UserPermissionsDto;
import com.servicedesk.api.domain.dto.UserRoleDto;
import com.servicedesk.api.domain.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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
@RequestMapping("/api/user")
@Tag(name = "Usuarios", description = "Gestión de usuarios, rol único y permisos adicionales")
public class UserController {

    private final UserService service;

    public UserController(UserService service) {
        this.service = service;
    }

    @GetMapping("/all")
    @PreAuthorize("hasAuthority('USER_READ')")
    @Operation(summary = "Lista todos los usuarios")
    public List<UserDto> all() {
        return service.findAll();
    }

    @PostMapping("/add")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('USER_CREATE')")
    @Operation(summary = "Crea un usuario (ROLE_ASSIGN para rol, PERMISSION_ASSIGN para permisos)")
    public UserDto add(@Valid @RequestBody UserDto dto, Authentication authentication) {
        return service.create(dto, AuthenticatedUser.from(authentication));
    }

    @PutMapping("/update")
    @PreAuthorize("hasAuthority('USER_UPDATE')")
    @Operation(summary = "Actualización parcial: los campos null se conservan")
    public UserDto update(@Valid @RequestBody UserDto dto, Authentication authentication) {
        return service.update(dto, AuthenticatedUser.from(authentication));
    }

    @PostMapping("/assignRole")
    @PreAuthorize("hasAuthority('ROLE_ASSIGN')")
    @Operation(summary = "Reemplaza el rol único del usuario")
    public UserDto assignRole(@Valid @RequestBody UserRoleDto dto) {
        return service.assignRole(dto.username(), dto.role());
    }

    @PostMapping("/assignPermission")
    @PreAuthorize("hasAuthority('PERMISSION_ASSIGN')")
    @Operation(summary = "Otorga un permiso adicional al usuario")
    public UserPermissionsDto assignPermission(@Valid @RequestBody UserPermissionDto dto) {
        return service.addPermission(dto.username(), dto.permission());
    }

    @DeleteMapping("/{username}/permissions/{permission}")
    @PreAuthorize("hasAuthority('PERMISSION_ASSIGN')")
    @Operation(summary = "Retira un permiso adicional del usuario")
    public UserPermissionsDto removePermission(@PathVariable String username, @PathVariable String permission) {
        return service.removePermission(username, permission);
    }

    @GetMapping("/{username}/permissions")
    @PreAuthorize("hasAuthority('USER_READ')")
    @Operation(summary = "Permisos de rol, adicionales y efectivos de un usuario")
    public UserPermissionsDto permissions(@PathVariable String username) {
        return service.permissions(username);
    }

    @GetMapping("/permissions")
    @PreAuthorize("hasAuthority('PERMISSION_ASSIGN')")
    @Operation(summary = "Nombres de permisos asignables")
    public List<String> permissionNames() {
        return service.permissionNames();
    }

    @DeleteMapping("/delete/{name}")
    @PreAuthorize("hasAuthority('USER_DELETE')")
    @Operation(summary = "Elimina un usuario (y su perfil técnico) si no tiene historial operativo")
    public Map<String, Object> delete(@PathVariable String name, Authentication authentication) {
        service.delete(name, AuthenticatedUser.from(authentication));
        return Map.of("message", "Usuario eliminado correctamente", "username", name);
    }

    @PostMapping("/{username}/reset-password")
    @PreAuthorize("hasAuthority('USER_UPDATE') or hasRole('ADMIN')")
    @Operation(summary = "Asigna una clave temporal y obliga a cambiarla en el próximo ingreso")
    public Map<String, Object> resetPassword(@PathVariable String username,
                                             @Valid @RequestBody(required = false) ResetPassword body) {
        String temporary = service.resetPassword(username, body == null ? null : body.temporaryPassword());
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Contraseña restablecida correctamente");
        response.put("temporaryPassword", temporary);
        response.put("mustChangePassword", true);
        return response;
    }
}
