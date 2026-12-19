package com.servicedesk.api.modules.comment.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.domain.service.UserRoles;
import com.servicedesk.api.modules.comment.dto.CommentCreateRequest;
import com.servicedesk.api.modules.comment.dto.CommentResponse;
import com.servicedesk.api.modules.comment.entity.Comment;
import com.servicedesk.api.modules.comment.enums.CommentVisibility;
import com.servicedesk.api.modules.comment.mapper.CommentMapper;
import com.servicedesk.api.modules.comment.repository.CommentRepository;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import com.servicedesk.api.modules.ticket.repository.TicketRepository;
import com.servicedesk.api.modules.ticket.service.TicketAccessPolicy;
import com.servicedesk.api.persistance.entity.UserEntity;
import jakarta.persistence.EntityManager;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CommentService {

    private final CommentRepository comments;
    private final TicketRepository tickets;
    private final TicketAccessPolicy accessPolicy;
    private final EntityManager entityManager;

    public CommentService(CommentRepository comments, TicketRepository tickets, TicketAccessPolicy accessPolicy,
                          EntityManager entityManager) {
        this.comments = comments;
        this.tickets = tickets;
        this.accessPolicy = accessPolicy;
        this.entityManager = entityManager;
    }

    @Transactional
    public CommentResponse create(Long ticketId, CommentCreateRequest request, AuthenticatedUser user) {
        Ticket ticket = find(ticketId);
        if (!canWrite(ticket, user)) {
            throw ApiErrors.forbidden("No puedes comentar en este ticket");
        }
        if (ticket.getStatus() == TicketStatus.CLOSED) {
            throw ApiErrors.badRequest("No se puede comentar un ticket CLOSED");
        }
        CommentVisibility visibility = request.visibility() == null ? CommentVisibility.PUBLIC : request.visibility();
        if (visibility == CommentVisibility.INTERNAL && !seesInternal(ticket, user)) {
            throw ApiErrors.forbidden("Solo ADMIN o el técnico asignado pueden publicar notas internas");
        }
        Comment comment = comments.save(Comment.builder()
                .ticket(ticket)
                .author(entityManager.getReference(UserEntity.class, user.username()))
                .content(request.content().trim())
                .visibility(visibility)
                .build());
        return CommentMapper.toResponse(comment);
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> list(Long ticketId, AuthenticatedUser user) {
        Ticket ticket = find(ticketId);
        if (!canRead(ticket, user)) {
            throw ApiErrors.forbidden("No tienes acceso a los comentarios de este ticket");
        }
        boolean internal = seesInternal(ticket, user);
        return comments.findByTicketIdOrderByCreatedAtAscIdAsc(ticketId).stream()
                .filter(c -> internal || c.getVisibility() == CommentVisibility.PUBLIC)
                .map(CommentMapper::toResponse)
                .toList();
    }

    private boolean canWrite(Ticket ticket, AuthenticatedUser user) {
        if (user.isAdmin() || accessPolicy.isAssignedTechnician(ticket, user)) {
            return true;
        }
        return accessPolicy.isApplicant(ticket, user)
                && (user.hasRole(UserRoles.USER)
                || user.hasAuthority(UserRoles.COMMENT_CREATE)
                || user.hasAuthority(UserRoles.COMMENT_READ));
    }

    private boolean canRead(Ticket ticket, AuthenticatedUser user) {
        return user.isAdmin()
                || accessPolicy.isAssignedTechnician(ticket, user)
                || accessPolicy.isApplicant(ticket, user)
                || user.hasAuthority(UserRoles.TICKET_READ_ALL);
    }

    private boolean seesInternal(Ticket ticket, AuthenticatedUser user) {
        return user.isAdmin() || accessPolicy.isAssignedTechnician(ticket, user);
    }

    private Ticket find(Long ticketId) {
        return tickets.findById(ticketId).orElseThrow(() -> ApiErrors.notFound("Ticket no encontrado"));
    }
}
