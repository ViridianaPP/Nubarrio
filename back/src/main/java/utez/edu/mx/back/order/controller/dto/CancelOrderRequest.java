package utez.edu.mx.back.order.controller.dto;

import jakarta.validation.constraints.Size;

public record CancelOrderRequest(
        @Size(max = 500, message = "El motivo no debe exceder 500 caracteres")
        String reason
) {
}
