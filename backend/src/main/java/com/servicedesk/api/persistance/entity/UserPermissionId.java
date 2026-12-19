package com.servicedesk.api.persistance.entity;

import java.io.Serializable;

public record UserPermissionId(String username, String permission) implements Serializable {

    public UserPermissionId() {
        this(null, null);
    }
}
