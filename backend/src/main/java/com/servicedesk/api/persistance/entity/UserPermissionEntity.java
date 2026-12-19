package com.servicedesk.api.persistance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Permiso adicional otorgado directamente a un usuario (tabla {@code user_permission}). */
@Entity
@Table(name = "user_permission")
@IdClass(UserPermissionId.class)
@Getter
@Setter
@NoArgsConstructor
public class UserPermissionEntity {

    @Id
    @Column(length = 50, nullable = false)
    private String username;

    @Id
    @Column(length = 50, nullable = false)
    private String permission;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "username", insertable = false, updatable = false)
    private UserEntity user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "permission", insertable = false, updatable = false)
    private PermissionEntity permissionEntity;

    public UserPermissionEntity(String username, String permission) {
        this.username = username;
        this.permission = permission;
    }
}
