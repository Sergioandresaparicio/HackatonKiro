package com.servicedesk.api.modules.technician.entity;

import com.servicedesk.api.modules.technician.enums.TechnicianAvailabilityStatus;
import com.servicedesk.api.persistance.entity.UserEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Perfil operativo de un técnico; comparte la PK {@code username} con {@link UserEntity}. */
@Entity
@Table(name = "technician_profiles")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TechnicianProfile {

    @Id
    @Column(length = 50)
    private String username;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "username")
    private UserEntity user;

    @Enumerated(EnumType.STRING)
    @Column(name = "availability_status", nullable = false, length = 20)
    private TechnicianAvailabilityStatus availabilityStatus;

    @Builder.Default
    @Column(name = "active_tickets_count", nullable = false)
    private Integer activeTicketsCount = 0;

    @Column(length = 100)
    private String specialty;

    @Column(name = "last_assigned_at")
    private LocalDateTime lastAssignedAt;

    @PrePersist
    void onCreate() {
        if (availabilityStatus == null) {
            availabilityStatus = TechnicianAvailabilityStatus.AVAILABLE;
        }
        if (activeTicketsCount == null) {
            activeTicketsCount = 0;
        }
    }
}
