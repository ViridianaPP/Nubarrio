package utez.edu.mx.back.sale.controller.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CancelSaleRequest(
        @NotBlank(message = "El motivo de la cancelación es obligatorio")
        @Size(max = 255, message = "El motivo no debe exceder 255 caracteres")
        String reason
) {
}
