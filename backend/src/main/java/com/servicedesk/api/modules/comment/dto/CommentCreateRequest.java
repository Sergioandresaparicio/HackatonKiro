package com.servicedesk.api.modules.comment.dto;

import com.servicedesk.api.modules.comment.enums.CommentVisibility;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** {@code visibility} es opcional y por defecto {@code PUBLIC}. */
public record CommentCreateRequest(
        @NotBlank @Size(max = 4000) String content,
        CommentVisibility visibility) {
}
