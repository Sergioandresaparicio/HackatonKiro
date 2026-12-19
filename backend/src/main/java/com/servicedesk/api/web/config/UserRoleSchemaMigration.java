package com.servicedesk.api.web.config;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Migra cuentas heredadas multi-rol al modelo de rol único (solo PostgreSQL). Se ejecuta antes
 * del bootstrap de seguridad.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class UserRoleSchemaMigration implements ApplicationRunner {

    static final String SCRIPT = "db/postgresql/single-role-and-user-permissions.sql";
    private static final Logger LOG = LoggerFactory.getLogger(UserRoleSchemaMigration.class);

    private final DataSource dataSource;
    private final JdbcTemplate jdbcTemplate;

    public UserRoleSchemaMigration(DataSource dataSource, JdbcTemplate jdbcTemplate) {
        this.dataSource = dataSource;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) throws IOException, SQLException {
        if (!isPostgreSql()) {
            LOG.info("Service Desk single-role migration skipped (database is not PostgreSQL)");
            return;
        }
        try (InputStream input = new ClassPathResource(SCRIPT).getInputStream()) {
            jdbcTemplate.execute(new String(input.readAllBytes(), StandardCharsets.UTF_8));
        }
        LOG.info("Service Desk single-role migration applied ({})", SCRIPT);
    }

    private boolean isPostgreSql() throws SQLException {
        try (Connection connection = dataSource.getConnection()) {
            return connection.getMetaData().getDatabaseProductName().toLowerCase().contains("postgresql");
        }
    }
}
