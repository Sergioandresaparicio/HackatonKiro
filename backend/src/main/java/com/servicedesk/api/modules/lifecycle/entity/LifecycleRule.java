package com.servicedesk.api.modules.lifecycle.entity;

import com.servicedesk.api.modules.lifecycle.enums.TransitionAction;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "ticket_lifecycle_rules", uniqueConstraints = @UniqueConstraint(
        name = "uk_lifecycle_transition", columnNames = {"current_status", "target_status", "action"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LifecycleRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "current_status", nullable = false, length = 20)
    private TicketStatus currentStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_status", nullable = false, length = 20)
    private TicketStatus targetStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "action", nullable = false, length = 30)
    private TransitionAction action;

    @Column(name = "required_role", nullable = false, length = 50)
    private String requiredRole;

    @Column(name = "must_be_applicant", nullable = false)
    private boolean mustBeApplicant;

    @Column(name = "must_be_assigned_technician", nullable = false)
    private boolean mustBeAssignedTechnician;
}
