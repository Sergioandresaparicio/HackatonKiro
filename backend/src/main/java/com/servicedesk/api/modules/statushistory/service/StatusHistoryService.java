package com.servicedesk.api.modules.statushistory.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.modules.statushistory.dto.StatusHistoryResponse;
import com.servicedesk.api.modules.statushistory.entity.StatusHistory;
import com.servicedesk.api.modules.statushistory.enums.StatusHistoryAction;
import com.servicedesk.api.modules.statushistory.mapper.StatusHistoryMapper;
import com.servicedesk.api.modules.statushistory.repository.StatusHistoryRepository;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import com.servicedesk.api.modules.ticket.repository.TicketRepository;
import com.servicedesk.api.modules.ticket.service.TicketAccessPolicy;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StatusHistoryService {

    private final StatusHistoryRepository repository;
    private final TicketRepository tickets;
    private final TicketAccessPolicy accessPolicy;

    public StatusHistoryService(StatusHistoryRepository repository, TicketRepository tickets,
                                TicketAccessPolicy accessPolicy) {
        this.repository = repository;
        this.tickets = tickets;
        this.accessPolicy = accessPolicy;
    }

    /** Solo se puede registrar historial dentro de la transacción del caso de uso. */
    @Transactional(propagation = Propagation.MANDATORY)
    public StatusHistory record(Ticket ticket, TicketStatus previousStatus, TicketStatus newStatus,
                                String changedBy, StatusHistoryAction action) {
        return repository.save(StatusHistory.builder()
                .ticket(ticket)
                .previousStatus(previousStatus)
                .newStatus(newStatus)
                .changedBy(changedBy)
                .action(action)
                .build());
    }

    @Transactional(readOnly = true)
    public List<StatusHistoryResponse> list(Long ticketId, AuthenticatedUser user) {
        Ticket ticket = tickets.findById(ticketId).orElseThrow(() -> ApiErrors.notFound("Ticket no encontrado"));
        accessPolicy.assertCanView(ticket, user);
        return repository.findByTicketIdOrderByChangedAtAscIdAsc(ticketId).stream()
                .map(StatusHistoryMapper::toResponse)
                .toList();
    }
}
