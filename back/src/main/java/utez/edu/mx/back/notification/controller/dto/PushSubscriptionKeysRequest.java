package utez.edu.mx.back.notification.controller.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PushSubscriptionKeysRequest(
        @NotBlank(message = "La llave p256dh es obligatoria")
        @Size(max = 150, message = "La llave p256dh no puede exceder 150 caracteres")
        @Pattern(regexp = "^[A-Za-z0-9_-]+={0,2}$", message = "La llave p256dh debe estar en base64url")
        String p256dh,

        @NotBlank(message = "La llave auth es obligatoria")
        @Size(max = 50, message = "La llave auth no puede exceder 50 caracteres")
        @Pattern(regexp = "^[A-Za-z0-9_-]+={0,2}$", message = "La llave auth debe estar en base64url")
        String auth
) {
}
