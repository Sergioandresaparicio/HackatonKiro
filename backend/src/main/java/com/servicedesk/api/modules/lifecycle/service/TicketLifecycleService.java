package com.servicedesk.api.modules.lifecycle.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.modules.assignment.enums.AssignmentType;
import com.servicedesk.api.modules.assignment.service.TicketAssignmentService;
import com.servicedesk.api.modules.lifecycle.dto.StateTransitionRequest;
import com.servicedesk.api.modules.lifecycle.dto.StateTransitionResponse;
import com.servicedesk.api.modules.lifecycle.entity.LifecycleRule;
import com.servicedesk.api.modules.lifecycle.enums.TransitionAction;
import com.servicedesk.api.modules.lifecycle.mapper.LifecycleMapper;
import com.servicedesk.api.modules.lifecycle.repository.LifecycleRuleRepository;
import com.servicedesk.api.modules.statushistory.entity.StatusHistory;
import com.servicedesk.api.modules.statushistory.enums.StatusHistoryAction;
import com.servicedesk.api.modules.statushistory.service.StatusHistoryService;
import com.servicedesk.api.modules.technician.service.TechnicianProfileService;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import com.servicedesk.api.modules.ticket.repository.TicketRepository;
import com.servicedesk.api.modules.ticket.service.TicketAccessPolicy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Aplica transiciones del ciclo de vida con el orden de validación:
 * 404 ticket → 403 visibilidad → 400 acción → 409 regla → 403 rol/permiso/propiedad.
 */
@Service
public class TicketLifecycleService {

    private final TicketRepository tickets;
    private final LifecycleRuleRepository rules;
    private final TicketAccessPolicy accessPolicy;
    private final TicketAssignmentService assignmentService;
    private final TechnicianProfileService technicianProfiles;
    private final StatusHistoryService history;

    public TicketLifecycleService(TicketRepository tickets, LifecycleRuleRepository rules,
                                  TicketAccessPolicy accessPolicy, TicketAssignmentService assignmentService,
                                  TechnicianProfileService technicianProfiles, StatusHistoryService history) {
        this.tickets = tickets;
        this.rules = rules;
        this.accessPolicy = accessPolicy;
        this.assignmentService = assignmentService;
        this.technicianProfiles = technicianProfiles;
        this.history = history;
    }

    @Transactional
    public StateTransitionResponse transition(Long ticketId, StateTransitionRequest request, AuthenticatedUser user) {
        Ticket ticket = tickets.findForUpdate(ticketId)
                .orElseThrow(() -> ApiErrors.notFound("Ticket no encontrado"));
        accessPolicy.assertCanView(ticket, user);

        TransitionAction action = resolveAction(request, ticket.getStatus());
        LifecycleRule rule = rules.findFirstByCurrentStatusAndAction(ticket.getStatus(), action)
                .orElseThrow(() -> ApiErrors.conflict("Transición no permitida: " + ticket.getStatus()
                        + " → " + action));
        assertAllowed(rule, ticket, user);

        TicketStatus previous = ticket.getStatus();
        String technicianBefore = ticket.getTechnicianUsername();
        switch (action) {
            case ASSIGN, REASSIGN -> assignmentService.applyAssignment(ticket,
                    request == null ? null : request.technicianUsername(), user.username(),
                    action == TransitionAction.ASSIGN ? AssignmentType.INITIAL : AssignmentType.REASSIGNMENT,
                    action == TransitionAction.REASSIGN ? "Reasignación desde transición de ciclo de vida" : null);
            case RESOLVE -> {
                technicianProfiles.decrementLoad(technicianBefore);
                ticket.setStatus(rule.getTargetStatus());
            }
            default -> ticket.setStatus(rule.getTargetStatus());
        }
        tickets.save(ticket);
        StatusHistory entry = history.record(ticket, previous, ticket.getStatus(), user.username(),
                historyAction(action));
        return LifecycleMapper.toResponse(ticket, action, entry);
    }

    private static TransitionAction resolveAction(StateTransitionRequest request, TicketStatus current) {
        if (request == null) {
            throw ApiErrors.badRequest("Debes indicar 'action' o 'status'");
        }
        if (request.action() != null && !request.action().isBlank()) {
            return TransitionAction.parse(request.action())
                    .orElseThrow(() -> ApiErrors.badRequest("Acción de transición inválida: " + request.action()));
        }
        if (request.status() != null && !request.status().isBlank()) {
            TicketStatus target;
            try {
                target = TicketStatus.fromString(request.status());
            } catch (IllegalArgumentException ex) {
                throw ApiErrors.badRequest("Estado de destino inválido: " + request.status());
            }
            return switch (target) {
                case ASSIGNED -> current == TicketStatus.OPEN ? TransitionAction.ASSIGN : TransitionAction.REASSIGN;
                case IN_PROGRESS -> TransitionAction.START_PROGRESS;
                case RESOLVED -> TransitionAction.RESOLVE;
                case CLOSED -> TransitionAction.CONFIRM_CLOSE;
                case OPEN -> throw ApiErrors.badRequest("No se puede volver al estado OPEN");
            };
        }
        throw ApiErrors.badRequest("Debes indicar 'action' o 'status'");
    }

    private void assertAllowed(LifecycleRule rule, Ticket ticket, AuthenticatedUser user) {
        boolean admin = user.isAdmin();
        boolean roleOk = admin || user.hasRole(rule.getRequiredRole())
                || user.hasAuthority(rule.getAction().grantingPermission());
        if (!roleOk) {
            throw ApiErrors.forbidden("Tu rol no permite la acción " + rule.getAction());
        }
        if (!admin && rule.isMustBeApplicant() && !accessPolicy.isApplicant(ticket, user)) {
            throw ApiErrors.forbidden("Solo el solicitante puede ejecutar " + rule.getAction());
        }
        if (!admin && rule.isMustBeAssignedTechnician() && !accessPolicy.isAssignedTechnician(ticket, user)) {
            throw ApiErrors.forbidden("Solo el técnico asignado puede ejecutar " + rule.getAction());
        }
    }

    private static StatusHistoryAction historyAction(TransitionAction action) {
        return switch (action) {
            case ASSIGN, REASSIGN -> StatusHistoryAction.ASSIGNMENT;
            case CONFIRM_CLOSE -> StatusHistoryAction.CLOSURE;
            default -> StatusHistoryAction.STATUS_TRANSITION;
        };
    }
}
