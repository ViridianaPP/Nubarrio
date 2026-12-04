package utez.edu.mx.back.category.controller.dto;

import jakarta.validation.constraints.NotNull;

public record UpdateCategoryStatusRequest(
        @NotNull(message = "El estado es obligatorio")
        Boolean active
) {
}
