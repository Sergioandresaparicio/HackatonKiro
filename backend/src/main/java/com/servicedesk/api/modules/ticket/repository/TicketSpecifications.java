package com.servicedesk.api.modules.ticket.repository;

import com.servicedesk.api.modules.ticket.entity.Ticket;
import com.servicedesk.api.modules.ticket.enums.TicketCategory;
import com.servicedesk.api.modules.ticket.enums.TicketPriority;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import org.springframework.data.jpa.domain.Specification;

/** Filtros combinables para {@code GET /api/tickets}. Las categorías/prioridades se comparan canónicas. */
public final class TicketSpecifications {

    private TicketSpecifications() {
    }

    public static Specification<Ticket> hasStatus(TicketStatus status) {
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    public static Specification<Ticket> hasPriority(TicketPriority priority) {
        return (root, query, cb) -> cb.equal(root.get("priority"), priority.canonical());
    }

    public static Specification<Ticket> hasCategory(TicketCategory category) {
        return (root, query, cb) -> cb.equal(root.get("category"), category.canonical());
    }

    public static Specification<Ticket> applicantIs(String username) {
        return (root, query, cb) -> cb.equal(root.get("applicant").get("username"), username);
    }

    public static Specification<Ticket> technicianIs(String username) {
        return (root, query, cb) -> cb.equal(root.get("technician").get("username"), username);
    }
}
