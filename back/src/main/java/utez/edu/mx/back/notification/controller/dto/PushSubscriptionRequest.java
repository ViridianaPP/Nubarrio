package utez.edu.mx.back.notification.controller.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Mismo formato que devuelve {@code PushSubscription.toJSON()} en el navegador. Se ignora {@code expirationTime}.
 */
public record PushSubscriptionRequest(
        @NotBlank(message = "El endpoint es obligatorio")
        @Size(max = 500, message = "El endpoint no puede exceder 500 caracteres")
        @Pattern(regexp = "^https://\\S+$", message = "El endpoint debe ser una URL https válida")
        String endpoint,

        @NotNull(message = "Las llaves de la suscripción son obligatorias")
        @Valid
        PushSubscriptionKeysRequest keys
) {
}
