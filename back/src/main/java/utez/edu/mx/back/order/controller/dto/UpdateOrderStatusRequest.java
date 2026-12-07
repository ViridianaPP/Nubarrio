package utez.edu.mx.back.order.controller.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import utez.edu.mx.back.order.model.OrderStatus;

public record UpdateOrderStatusRequest(
        @NotNull(message = "El estado es obligatorio")
        OrderStatus status,

        @Size(max = 500, message = "El motivo no debe exceder 500 caracteres")
        String reason
) {
}
