package utez.edu.mx.back.notification.controller.dto;

public record VapidPublicKeyResponse(
        boolean enabled,
        String publicKey
) {
}
