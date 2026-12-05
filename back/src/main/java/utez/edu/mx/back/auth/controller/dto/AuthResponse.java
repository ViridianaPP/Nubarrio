package utez.edu.mx.back.auth.controller.dto;

import utez.edu.mx.back.user.controller.dto.UserResponse;

public record AuthResponse(
        String token,
        String tokenType,
        long expiresIn,
        UserResponse user
) {
}
