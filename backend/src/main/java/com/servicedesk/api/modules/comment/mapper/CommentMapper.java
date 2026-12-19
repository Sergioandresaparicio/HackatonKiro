package com.servicedesk.api.modules.comment.mapper;

import com.servicedesk.api.modules.comment.dto.CommentResponse;
import com.servicedesk.api.modules.comment.entity.Comment;

public final class CommentMapper {

    private CommentMapper() {
    }

    public static CommentResponse toResponse(Comment comment) {
        return new CommentResponse(comment.getId(), comment.getTicket().getId(), comment.getContent(),
                comment.getAuthor().getUsername(), comment.getVisibility(), comment.getCreatedAt());
    }
}
