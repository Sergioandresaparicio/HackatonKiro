package com.servicedesk.api.web.config;

import com.servicedesk.api.domain.service.SecurityBootstrapService;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;

/** Ejecuta la siembra de seguridad después de {@link UserRoleSchemaMigration}. */
@Configuration(proxyBeanMethods = false)
public class SecurityBootstrapConfig {

    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE + 1)
    public ApplicationRunner securityBootstrapRunner(SecurityBootstrapService bootstrapService) {
        return args -> bootstrapService.initialize();
    }
}
