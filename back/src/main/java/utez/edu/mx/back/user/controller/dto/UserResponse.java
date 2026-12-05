package utez.edu.mx.back.user.controller.dto;

import utez.edu.mx.back.user.model.Role;

import java.time.LocalDateTime;

public record UserResponse(
        Long id,
        String name,
        String lastName,
        String email,
        String phone,
        Role role,
        boolean active,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
