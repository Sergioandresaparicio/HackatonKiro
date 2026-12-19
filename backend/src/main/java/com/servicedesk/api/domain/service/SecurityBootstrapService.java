package com.servicedesk.api.domain.service;

import com.servicedesk.api.domain.dto.UserDto;
import com.servicedesk.api.domain.repository.SecurityCatalogDomainRepository;
import com.servicedesk.api.domain.repository.UserDomainRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Siembra idempotente de permisos, roles base y la cuenta {@code superadmin}. */
@Service
public class SecurityBootstrapService {

    private static final Logger LOG = LoggerFactory.getLogger(SecurityBootstrapService.class);

    private final SecurityCatalogDomainRepository catalog;
    private final UserDomainRepository users;
    private final boolean enabled;
    private final String adminUsername;
    private final String adminEmail;
    private final String adminPassword;

    public SecurityBootstrapService(SecurityCatalogDomainRepository catalog, UserDomainRepository users,
                                    @Value("${app.bootstrap.enabled:true}") boolean enabled,
                                    @Value("${app.bootstrap.username:superadmin}") String adminUsername,
                                    @Value("${app.bootstrap.email:superadmin@servicedesk.local}") String adminEmail,
                                    @Value("${app.bootstrap.password:}") String adminPassword) {
        this.catalog = catalog;
        this.users = users;
        this.enabled = enabled;
        this.adminUsername = adminUsername;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Transactional
    public void initialize() {
        UserRoles.ALL_PERMISSIONS.forEach(catalog::ensurePermission);
        catalog.ensureRole(UserRoles.ADMIN, UserRoles.ALL_PERMISSIONS);
        catalog.ensureRole(UserRoles.TECHNICIAN, UserRoles.TECHNICIAN_PERMISSIONS);
        catalog.ensureRole(UserRoles.USER, UserRoles.USER_PERMISSIONS);

        if (!enabled) {
            LOG.info("Service Desk bootstrap admin disabled");
            return;
        }
        if (users.exists(adminUsername)) {
            return;
        }
        if (adminPassword == null || adminPassword.isBlank()) {
            LOG.warn("Service Desk bootstrap skipped: app.bootstrap.password is empty");
            return;
        }
        users.save(new UserDto(adminUsername, adminEmail, adminPassword, false, false, false,
                UserRoles.ADMIN, null, null), UserRoles.ADMIN, false);
        LOG.info("Service Desk bootstrap admin '{}' created", adminUsername);
    }
}
