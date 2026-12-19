package com.servicedesk.api.modules.comment.dto;

import com.servicedesk.api.modules.comment.enums.CommentVisibility;
import java.time.LocalDateTime;

public record CommentResponse(
        Long id,
        Long ticketId,
        String content,
        String authorUsername,
        CommentVisibility visibility,
        LocalDateTime createdAt) {
}
