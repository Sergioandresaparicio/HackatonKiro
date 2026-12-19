package com.servicedesk.api.domain.service;

import java.util.List;
import java.util.Set;

/** Catálogo base de roles y permisos de Service Desk. */
public final class UserRoles {

    public static final String ADMIN = "ADMIN";
    public static final String TECHNICIAN = "TECHNICIAN";
    public static final String USER = "USER";

    public static final String USER_READ = "USER_READ";
    public static final String USER_CREATE = "USER_CREATE";
    public static final String USER_UPDATE = "USER_UPDATE";
    public static final String USER_DELETE = "USER_DELETE";
    public static final String ROLE_ASSIGN = "ROLE_ASSIGN";
    public static final String PERMISSION_ASSIGN = "PERMISSION_ASSIGN";
    public static final String ROLE_MANAGE = "ROLE_MANAGE";
    public static final String PERMISSION_MANAGE = "PERMISSION_MANAGE";
    public static final String TICKET_CREATE = "TICKET_CREATE";
    public static final String TICKET_READ_OWN = "TICKET_READ_OWN";
    public static final String TICKET_UPDATE_OWN = "TICKET_UPDATE_OWN";
    public static final String TICKET_CLOSE = "TICKET_CLOSE";
    public static final String TICKET_READ_ASSIGNED = "TICKET_READ_ASSIGNED";
    public static final String TICKET_STATUS_UPDATE = "TICKET_STATUS_UPDATE";
    public static final String TICKET_READ_ALL = "TICKET_READ_ALL";
    public static final String TICKET_ASSIGN = "TICKET_ASSIGN";
    public static final String REPORT_READ = "REPORT_READ";
    public static final String COMMENT_CREATE = "COMMENT_CREATE";
    public static final String COMMENT_READ = "COMMENT_READ";
    public static final String HISTORY_READ = "HISTORY_READ";

    public static final List<String> BASE_ROLES = List.of(ADMIN, TECHNICIAN, USER);

    public static final List<String> ALL_PERMISSIONS = List.of(
            USER_READ, USER_CREATE, USER_UPDATE, USER_DELETE,
            ROLE_ASSIGN, PERMISSION_ASSIGN, ROLE_MANAGE, PERMISSION_MANAGE,
            TICKET_CREATE, TICKET_READ_OWN, TICKET_UPDATE_OWN, TICKET_CLOSE,
            TICKET_READ_ASSIGNED, TICKET_STATUS_UPDATE, TICKET_READ_ALL, TICKET_ASSIGN,
            REPORT_READ, COMMENT_CREATE, COMMENT_READ, HISTORY_READ);

    public static final Set<String> TECHNICIAN_PERMISSIONS = Set.of(
            TICKET_READ_ASSIGNED, TICKET_STATUS_UPDATE, COMMENT_CREATE, COMMENT_READ, HISTORY_READ, USER_READ);

    public static final Set<String> USER_PERMISSIONS = Set.of(
            TICKET_CREATE, TICKET_READ_OWN, TICKET_UPDATE_OWN, TICKET_CLOSE,
            COMMENT_CREATE, COMMENT_READ, HISTORY_READ);

    private UserRoles() {
    }
}
