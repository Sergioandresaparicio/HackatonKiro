package com.servicedesk.api.modules.comment.controller;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.modules.comment.dto.CommentCreateRequest;
import com.servicedesk.api.modules.comment.dto.CommentResponse;
import com.servicedesk.api.modules.comment.service.CommentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tickets/{ticketId}/comments")
@Tag(name = "Comentarios", description = "Comentarios públicos e internos del ticket")
public class CommentController {

    private final CommentService service;

    public CommentController(CommentService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Lista comentarios visibles en orden cronológico")
    public List<CommentResponse> list(@PathVariable Long ticketId, Authentication authentication) {
        return service.list(ticketId, AuthenticatedUser.from(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Publica un comentario PUBLIC o INTERNAL")
    public CommentResponse create(@PathVariable Long ticketId, @Valid @RequestBody CommentCreateRequest request,
                                  Authentication authentication) {
        return service.create(ticketId, request, AuthenticatedUser.from(authentication));
    }
}
