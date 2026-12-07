package utez.edu.mx.back.order.controller.dto;

import jakarta.validation.constraints.Size;

/**
 * Código que presenta el cliente al recibir su pedido: el token leído del QR o el código de respaldo de 8 caracteres.
 * Basta con uno; si llegan ambos se usa el token del QR.
 */
public record DeliveryCodeRequest(
        @Size(max = 64, message = "El token del código QR no es válido")
        String qrToken,

        @Size(max = 20, message = "El código de respaldo no es válido")
        String backupCode
) {
}
