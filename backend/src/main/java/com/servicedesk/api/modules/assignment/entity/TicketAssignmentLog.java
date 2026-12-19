package com.servicedesk.api.modules.assignment.entity;

import com.servicedesk.api.modules.assignment.enums.AssignmentType;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Auditoría inmutable de asignaciones y reasignaciones. */
@Entity
@Table(name = "ticket_assignment_logs",
        indexes = @Index(name = "idx_assignment_ticket", columnList = "ticket_id, assigned_at"))
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TicketAssignmentLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id", nullable = false, updatable = false)
    private Ticket ticket;

    /** Nulo en la asignación {@code INITIAL}. */
    @Column(name = "previous_technician", length = 50, updatable = false)
    private String previousTechnician;

    @Column(name = "new_technician", nullable = false, length = 50, updatable = false)
    private String newTechnician;

    @Column(name = "assigned_by", nullable = false, length = 50, updatable = false)
    private String assignedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "assignment_type", nullable = false, length = 20, updatable = false)
    private AssignmentType assignmentType;

    @Column(length = 300, updatable = false)
    private String justification;

    @Column(name = "assigned_at", nullable = false, updatable = false)
    private LocalDateTime assignedAt;

    @PrePersist
    void onCreate() {
        if (assignedAt == null) {
            assignedAt = LocalDateTime.now();
        }
    }
}
