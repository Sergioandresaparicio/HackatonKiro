package com.servicedesk.api.persistance.entity;

import java.io.Serializable;

public record UserRoleId(String username, String role) implements Serializable {

    public UserRoleId() {
        this(null, null);
    }
}
