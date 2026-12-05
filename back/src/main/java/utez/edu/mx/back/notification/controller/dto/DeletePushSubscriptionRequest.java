package utez.edu.mx.back.notification.controller.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DeletePushSubscriptionRequest(
        @NotBlank(message = "El endpoint es obligatorio")
        @Size(max = 500, message = "El endpoint no puede exceder 500 caracteres")
        String endpoint
) {
}
