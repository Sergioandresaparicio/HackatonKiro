package com.servicedesk.api.domain.service;

import com.servicedesk.api.domain.dto.UserCredentials;
import com.servicedesk.api.domain.repository.UserDomainRepository;
import java.util.ArrayList;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

/**
 * Carga usuarios por {@code username} o, en su defecto, por correo en minúsculas. Las autoridades
 * son {@code ROLE_<rol>} más los permisos efectivos (rol ∪ adicionales).
 */
@Service
public class UserSecurityService implements UserDetailsService {

    private final UserDomainRepository users;

    public UserSecurityService(UserDomainRepository users) {
        this.users = users;
    }

    @Override
    public UserDetails loadUserByUsername(String identifier) {
        UserCredentials credentials = users.loadUserByUsername(identifier)
                .orElseThrow(() -> new UsernameNotFoundException("Usuario no encontrado"));
        List<GrantedAuthority> authorities = new ArrayList<>();
        if (credentials.role() != null) {
            authorities.add(new SimpleGrantedAuthority("ROLE_" + credentials.role()));
        }
        credentials.effectivePermissions().stream().sorted()
                .forEach(permission -> authorities.add(new SimpleGrantedAuthority(permission)));
        return User.withUsername(credentials.username())
                .password(credentials.passwordHash())
                .authorities(authorities)
                .accountLocked(credentials.locked())
                .disabled(credentials.disabled())
                .accountExpired(false)
                .credentialsExpired(false)
                .build();
    }
}
