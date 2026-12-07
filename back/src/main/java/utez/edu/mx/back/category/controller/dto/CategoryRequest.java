package utez.edu.mx.back.category.controller.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
        @NotBlank(message = "El nombre de la categoría es obligatorio")
        @Size(max = 80, message = "El nombre de la categoría no debe exceder 80 caracteres")
        String name,

        @Size(max = 255, message = "La descripción no debe exceder 255 caracteres")
        String description
) {
}
