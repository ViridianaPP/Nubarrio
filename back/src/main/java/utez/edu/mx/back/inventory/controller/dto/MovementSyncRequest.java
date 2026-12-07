package utez.edu.mx.back.inventory.controller.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record MovementSyncRequest(
        @NotEmpty(message = "Debes enviar al menos una operación")
        @Size(max = 100, message = "Solo se pueden sincronizar 100 operaciones por lote")
        List<MovementRequest> operations
) {
}
