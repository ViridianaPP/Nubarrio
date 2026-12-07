package utez.edu.mx.back.store.controller.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import utez.edu.mx.back.store.model.StoreStatus;

public record UpdateStoreStatusRequest(
        @NotNull(message = "El estado es obligatorio")
        StoreStatus status,

        @Size(max = 255, message = "El motivo no debe exceder 255 caracteres")
        String reason
) {
}
