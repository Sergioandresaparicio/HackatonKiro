package com.servicedesk.api.domain.dto;

public record LoginResponseDto(String token, String username, boolean mustChangePassword) {
}
