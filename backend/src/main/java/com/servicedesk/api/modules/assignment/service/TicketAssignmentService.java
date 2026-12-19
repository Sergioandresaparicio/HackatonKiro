package com.servicedesk.api.modules.assignment.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.repository.UserDomainRepository;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.domain.service.UserRoles;
import com.servicedesk.api.modules.assignment.dto.TicketAssignmentResponse;
import com.servicedesk.api.modules.assignment.entity.TicketAssignmentLog;
import com.servicedesk.api.modules.assignment.enums.AssignmentType;
import com.servicedesk.api.modules.assignment.mapper.AssignmentMapper;
import com.servicedesk.api.modules.statushistory.enums.StatusHistoryAction;
import com.servicedesk.api.modules.statushistory.service.StatusHistoryService;
import com.servicedesk.api.modules.technician.service.TechnicianProfileService;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import com.servicedesk.api.modules.ticket.repository.TicketRepository;
import com.servicedesk.api.persistance.entity.UserEntity;
import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TicketAssignmentService {

    private final TicketRepository tickets;
    private final UserDomainRepository users;
    private final TechnicianProfileService technicianProfiles;
    private final AssignmentLogService assignmentLogs;
    private final StatusHistoryService history;
    private final EntityManager entityManager;

    public TicketAssignmentService(TicketRepository tickets, UserDomainRepository users,
                                   TechnicianProfileService technicianProfiles, AssignmentLogService assignmentLogs,
                                   StatusHistoryService history, EntityManager entityManager) {
        this.tickets = tickets;
        this.users = users;
        this.technicianProfiles = technicianProfiles;
        this.assignmentLogs = assignmentLogs;
        this.history = history;
        this.entityManager = entityManager;
    }

    @Transactional
    public TicketAssignmentResponse assign(Long ticketId, String technicianUsername, AuthenticatedUser actor) {
        Ticket ticket = lock(ticketId);
        if (ticket.getStatus() != TicketStatus.OPEN) {
            throw ApiErrors.badRequest("Solo se pueden asignar tickets en estado OPEN (estado actual: "
                    + ticket.getStatus() + ")");
        }
        TicketAssignmentLog log = applyAssignment(ticket, technicianUsername, actor.username(),
                AssignmentType.INITIAL, null);
        history.record(ticket, TicketStatus.OPEN, TicketStatus.ASSIGNED, actor.username(),
                StatusHistoryAction.ASSIGNMENT);
        return AssignmentMapper.toResponse(log, ticket.getStatus());
    }

    @Transactional
    public TicketAssignmentResponse reassign(Long ticketId, String technicianUsername, String justification,
                                             AuthenticatedUser actor) {
        Ticket ticket = lock(ticketId);
        if (ticket.getStatus() != TicketStatus.ASSIGNED) {
            throw ApiErrors.badRequest("Solo se pueden reasignar tickets en estado ASSIGNED (estado actual: "
                    + ticket.getStatus() + ")");
        }
        if (justification == null || justification.isBlank()) {
            throw ApiErrors.badRequest("La reasignación requiere una justificación");
        }
        TicketAssignmentLog log = applyAssignment(ticket, technicianUsername, actor.username(),
                AssignmentType.REASSIGNMENT, justification.trim());
        history.record(ticket, TicketStatus.ASSIGNED, TicketStatus.ASSIGNED, actor.username(),
                StatusHistoryAction.ASSIGNMENT);
        return AssignmentMapper.toResponse(log, ticket.getStatus());
    }

    /**
     * Núcleo compartido con las transiciones ASSIGN/REASSIGN: valida el técnico, sincroniza las
     * cargas de {@code technician_profiles} y registra {@code ticket_assignment_logs}.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public TicketAssignmentLog applyAssignment(Ticket ticket, String technicianUsername, String assignedBy,
                                               AssignmentType type, String justification) {
        if (technicianUsername == null || technicianUsername.isBlank()) {
            throw ApiErrors.badRequest("Debes indicar technicianUsername");
        }
        String technician = technicianUsername.trim();
        if (!users.exists(technician)) {
            throw ApiErrors.notFound("Técnico no encontrado: " + technician);
        }
        if (!UserRoles.TECHNICIAN.equals(users.findRole(technician).orElse(null))) {
            throw ApiErrors.forbidden("El usuario '" + technician + "' no tiene rol TECHNICIAN");
        }
        String previous = ticket.getTechnicianUsername();
        if (technician.equals(previous)) {
            throw ApiErrors.badRequest("El ticket ya está asignado a ese técnico");
        }
        if (previous != null) {
            technicianProfiles.decrementLoad(previous);
        }
        technicianProfiles.incrementLoad(technician);
        ticket.setTechnician(entityManager.getReference(UserEntity.class, technician));
        ticket.setStatus(TicketStatus.ASSIGNED);
        tickets.save(ticket);
        return assignmentLogs.record(ticket, previous, technician, assignedBy, type, justification);
    }

    private Ticket lock(Long ticketId) {
        return tickets.findForUpdate(ticketId).orElseThrow(() -> ApiErrors.notFound("Ticket no encontrado"));
    }
}
