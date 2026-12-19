package com.servicedesk.api.domain.dto;

import com.servicedesk.api.domain.service.UserRoles;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;

/** Vista inmutable del principal autenticado usada por las políticas de negocio. */
public record AuthenticatedUser(String username, Set<String> authorities) {

    public static AuthenticatedUser from(Authentication authentication) {
        Set<String> authorities = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toUnmodifiableSet());
        return new AuthenticatedUser(authentication.getName(), authorities);
    }

    public boolean hasRole(String role) {
        return authorities.contains("ROLE_" + role);
    }

    public boolean hasAuthority(String authority) {
        return authorities.contains(authority);
    }

    public boolean isAdmin() {
        return hasRole(UserRoles.ADMIN);
    }

    public boolean is(String otherUsername) {
        return otherUsername != null && otherUsername.equals(username);
    }
}
