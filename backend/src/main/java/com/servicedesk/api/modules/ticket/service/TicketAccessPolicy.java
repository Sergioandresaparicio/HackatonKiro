package com.servicedesk.api.modules.ticket.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.domain.service.UserRoles;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import org.springframework.stereotype.Component;

/** Reglas de visibilidad de tickets compartidas por todos los módulos. */
@Component
public class TicketAccessPolicy {

    public boolean canReadAll(AuthenticatedUser user) {
        return user.isAdmin() || user.hasAuthority(UserRoles.TICKET_READ_ALL);
    }

    public boolean readsAssignedScope(AuthenticatedUser user) {
        return user.hasRole(UserRoles.TECHNICIAN) || user.hasAuthority(UserRoles.TICKET_READ_ASSIGNED);
    }

    public boolean isApplicant(Ticket ticket, AuthenticatedUser user) {
        return user.is(ticket.getApplicantUsername());
    }

    public boolean isAssignedTechnician(Ticket ticket, AuthenticatedUser user) {
        return user.is(ticket.getTechnicianUsername());
    }

    public boolean canView(Ticket ticket, AuthenticatedUser user) {
        return canReadAll(user) || isApplicant(ticket, user) || isAssignedTechnician(ticket, user);
    }

    public void assertCanView(Ticket ticket, AuthenticatedUser user) {
        if (!canView(ticket, user)) {
            throw ApiErrors.forbidden("No tienes acceso a este ticket");
        }
    }
}
