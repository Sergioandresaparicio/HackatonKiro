package com.servicedesk.api.web.controller;

import com.servicedesk.api.domain.dto.ChangePasswordDto;
import com.servicedesk.api.domain.dto.LoginDto;
import com.servicedesk.api.domain.dto.LoginResponseDto;
import com.servicedesk.api.domain.dto.RegisterDto;
import com.servicedesk.api.domain.dto.UserCredentials;
import com.servicedesk.api.domain.dto.UserDto;
import com.servicedesk.api.domain.dto.UserPermissionsDto;
import com.servicedesk.api.domain.repository.UserDomainRepository;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.domain.service.UserService;
import com.servicedesk.api.web.config.JwtUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Autenticación", description = "Registro, login JWT, perfil y cambio de contraseña")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtUtil jwtUtil;
    private final UserService userService;
    private final UserDomainRepository users;

    public AuthController(AuthenticationManager authenticationManager, JwtUtil jwtUtil, UserService userService,
                          UserDomainRepository users) {
        this.authenticationManager = authenticationManager;
        this.jwtUtil = jwtUtil;
        this.userService = userService;
        this.users = users;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Registro público con rol USER")
    public Map<String, Object> register(@Valid @RequestBody RegisterDto dto) {
        UserDto created = userService.register(dto);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Usuario registrado correctamente");
        body.put("username", created.username());
        body.put("email", created.email());
        body.put("role", created.role());
        return body;
    }

    /** No valida la complejidad de la contraseña: la verificación la hace el AuthenticationManager. */
    @PostMapping("/login")
    @Operation(summary = "Inicio de sesión por usuario o correo; devuelve un JWT")
    public LoginResponseDto login(@RequestBody LoginDto dto) {
        String identifier = dto.getIdentifier();
        if (identifier == null || identifier.isBlank() || dto.getPassword() == null || dto.getPassword().isEmpty()) {
            throw ApiErrors.badRequest("Usuario/correo y contraseña son obligatorios");
        }
        try {
            Authentication authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(identifier, dto.getPassword()));
            String username = authentication.getName();
            boolean mustChange = users.loadUserByUsername(username)
                    .map(UserCredentials::mustChangePassword)
                    .orElse(false);
            return new LoginResponseDto(jwtUtil.create(username), username, mustChange);
        } catch (AuthenticationException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas o cuenta bloqueada");
        }
    }

    @PostMapping("/change-password")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Cambia la contraseña del usuario autenticado")
    public Map<String, Object> changePassword(@Valid @RequestBody ChangePasswordDto dto,
                                              Authentication authentication) {
        userService.changePassword(authentication.getName(), dto.currentPassword(), dto.newPassword());
        return Map.of("message", "Contraseña actualizada correctamente", "mustChangePassword", false);
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Rol y permisos efectivos del usuario autenticado")
    public UserPermissionsDto me(Authentication authentication) {
        return userService.permissions(authentication.getName());
    }
}
