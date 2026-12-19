package com.servicedesk.api.modules.ticket.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.modules.statushistory.enums.StatusHistoryAction;
import com.servicedesk.api.modules.statushistory.service.StatusHistoryService;
import com.servicedesk.api.modules.ticket.dto.TicketCreateRequest;
import com.servicedesk.api.modules.ticket.dto.TicketResponse;
import com.servicedesk.api.modules.ticket.dto.TicketUpdateRequest;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import com.servicedesk.api.modules.ticket.enums.TicketCategory;
import com.servicedesk.api.modules.ticket.enums.TicketPriority;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import com.servicedesk.api.modules.ticket.mapper.TicketMapper;
import com.servicedesk.api.modules.ticket.repository.TicketRepository;
import com.servicedesk.api.modules.ticket.repository.TicketSpecifications;
import com.servicedesk.api.persistance.entity.UserEntity;
import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TicketService {

    private final TicketRepository tickets;
    private final TicketAccessPolicy accessPolicy;
    private final StatusHistoryService historyService;
    private final EntityManager entityManager;

    public TicketService(TicketRepository tickets, TicketAccessPolicy accessPolicy,
                         StatusHistoryService historyService, EntityManager entityManager) {
        this.tickets = tickets;
        this.accessPolicy = accessPolicy;
        this.historyService = historyService;
        this.entityManager = entityManager;
    }

    @Transactional
    public TicketResponse create(TicketCreateRequest request, AuthenticatedUser user) {
        Ticket ticket = Ticket.builder()
                .title(request.title().trim())
                .description(request.description().trim())
                .category(request.category().canonical())
                .priority(request.priority().canonical())
                .status(TicketStatus.OPEN)
                .applicant(entityManager.getReference(UserEntity.class, user.username()))
                .build();
        tickets.save(ticket);
        historyService.record(ticket, null, TicketStatus.OPEN, user.username(), StatusHistoryAction.CREATION);
        return TicketMapper.toResponse(ticket);
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> list(TicketStatus status, TicketPriority priority, TicketCategory category,
                                     AuthenticatedUser user) {
        List<Specification<Ticket>> filters = new ArrayList<>();
        if (!accessPolicy.canReadAll(user)) {
            filters.add(accessPolicy.readsAssignedScope(user)
                    ? TicketSpecifications.technicianIs(user.username())
                    : TicketSpecifications.applicantIs(user.username()));
        }
        if (status != null) {
            filters.add(TicketSpecifications.hasStatus(status));
        }
        if (priority != null) {
            filters.add(TicketSpecifications.hasPriority(priority));
        }
        if (category != null) {
            filters.add(TicketSpecifications.hasCategory(category));
        }
        Sort sort = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
        return tickets.findAll(Specification.allOf(filters), sort).stream()
                .map(TicketMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public TicketResponse get(Long id, AuthenticatedUser user) {
        Ticket ticket = tickets.findById(id).orElseThrow(() -> ApiErrors.notFound("Ticket no encontrado"));
        accessPolicy.assertCanView(ticket, user);
        return TicketMapper.toResponse(ticket);
    }

    @Transactional
    public TicketResponse update(Long id, TicketUpdateRequest request, AuthenticatedUser user) {
        Ticket ticket = tickets.findForUpdate(id).orElseThrow(() -> ApiErrors.notFound("Ticket no encontrado"));
        if (!accessPolicy.isApplicant(ticket, user)) {
            throw ApiErrors.forbidden("Solo el solicitante puede editar el ticket");
        }
        if (ticket.getStatus() != TicketStatus.OPEN || ticket.getTechnician() != null) {
            throw ApiErrors.conflict("El ticket ya fue asignado o cambió de estado y no puede editarse");
        }
        ticket.setTitle(request.title().trim());
        ticket.setDescription(request.description().trim());
        ticket.setCategory(request.category().canonical());
        ticket.setPriority(request.priority().canonical());
        tickets.saveAndFlush(ticket);
        return TicketMapper.toResponse(ticket);
    }
}
