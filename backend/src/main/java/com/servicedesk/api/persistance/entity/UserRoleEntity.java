package com.servicedesk.api.persistance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Rol único del usuario. La clave compuesta conserva la forma de la tabla heredada multi-rol y
 * {@code uk_user_role_username} garantiza que cada usuario tenga exactamente un rol.
 */
@Entity
@Table(name = "user_role",
        uniqueConstraints = @UniqueConstraint(name = "uk_user_role_username", columnNames = "username"))
@IdClass(UserRoleId.class)
@Getter
@Setter
@NoArgsConstructor
public class UserRoleEntity {

    @Id
    @Column(length = 50, nullable = false)
    private String username;

    @Id
    @Column(length = 50, nullable = false)
    private String role;

    @Column(name = "granted_date", nullable = false)
    private LocalDateTime grantedDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "username", insertable = false, updatable = false)
    private UserEntity user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "role", insertable = false, updatable = false)
    private RoleEntity roleEntity;

    public UserRoleEntity(String username, String role) {
        this.username = username;
        this.role = role;
    }

    @PrePersist
    void onCreate() {
        if (grantedDate == null) {
            grantedDate = LocalDateTime.now();
        }
    }
}
