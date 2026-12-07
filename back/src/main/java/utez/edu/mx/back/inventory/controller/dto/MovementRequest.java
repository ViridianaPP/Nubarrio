package utez.edu.mx.back.inventory.controller.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import utez.edu.mx.back.inventory.model.MovementType;

public record MovementRequest(
        @NotNull(message = "El producto es obligatorio")
        Long productId,

        @NotNull(message = "El tipo de movimiento es obligatorio")
        MovementType type,

        @NotNull(message = "La cantidad es obligatoria")
        @Min(value = 0, message = "La cantidad no puede ser negativa")
        Integer quantity,

        @Size(max = 255, message = "El motivo no debe exceder 255 caracteres")
        String reason,

        @Size(max = 64, message = "El identificador de la operación no debe exceder 64 caracteres")
        @Pattern(regexp = "^[A-Za-z0-9_-]*$",
                message = "El identificador de la operación solo puede contener letras, números, guiones y guiones bajos")
        String clientOperationId
) {
}
