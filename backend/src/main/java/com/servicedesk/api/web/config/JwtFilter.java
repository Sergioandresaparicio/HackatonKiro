package com.servicedesk.api.web.config;

import com.auth0.jwt.exceptions.JWTVerificationException;
import com.servicedesk.api.domain.service.UserSecurityService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Autenticación stateless: valida el Bearer JWT, recarga el usuario desde BD y exige que la
 * cuenta esté habilitada, desbloqueada y vigente. Si falla, la petición sigue sin autenticar y
 * el {@code authenticationEntryPoint} responde 401 JSON en rutas protegidas.
 */
public class JwtFilter extends OncePerRequestFilter {

    public static final String JWT_ERROR_ATTRIBUTE = "servicedesk.jwt.error";

    private final JwtUtil jwtUtil;
    private final UserSecurityService userSecurityService;

    public JwtFilter(JwtUtil jwtUtil, UserSecurityService userSecurityService) {
        this.jwtUtil = jwtUtil;
        this.userSecurityService = userSecurityService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            authenticate(header.substring(7).trim(), request);
        }
        chain.doFilter(request, response);
    }

    private void authenticate(String token, HttpServletRequest request) {
        try {
            String username = jwtUtil.verify(token);
            UserDetails user = userSecurityService.loadUserByUsername(username);
            if (!user.isEnabled() || !user.isAccountNonLocked() || !user.isAccountNonExpired()
                    || !user.isCredentialsNonExpired()) {
                request.setAttribute(JWT_ERROR_ATTRIBUTE, "La cuenta está bloqueada o deshabilitada");
                return;
            }
            UsernamePasswordAuthenticationToken authentication =
                    UsernamePasswordAuthenticationToken.authenticated(user, null, user.getAuthorities());
            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContext context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(authentication);
            SecurityContextHolder.setContext(context);
        } catch (JWTVerificationException ex) {
            request.setAttribute(JWT_ERROR_ATTRIBUTE, "Token inválido o expirado");
        } catch (UsernameNotFoundException ex) {
            request.setAttribute(JWT_ERROR_ATTRIBUTE, "El usuario del token ya no existe");
        }
    }
}
