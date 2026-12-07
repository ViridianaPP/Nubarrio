package utez.edu.mx.back.product.controller.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import utez.edu.mx.back.utils.ValidationPatterns;

import java.math.BigDecimal;

public record CreateProductRequest(
        @NotNull(message = "La categoría es obligatoria")
        Long categoryId,

        @Size(max = 64, message = "El código de barras no debe exceder 64 caracteres")
        @Pattern(regexp = ValidationPatterns.BARCODE, message = ValidationPatterns.BARCODE_MESSAGE)
        String barcode,

        @NotBlank(message = "El nombre del producto es obligatorio")
        @Size(max = 150, message = "El nombre del producto no debe exceder 150 caracteres")
        String name,

        @Size(max = 500, message = "La descripción no debe exceder 500 caracteres")
        String description,

        @NotNull(message = "El precio es obligatorio")
        @DecimalMin(value = "0.01", message = "El precio debe ser mayor a 0")
        @Digits(integer = 10, fraction = 2, message = "El precio debe tener máximo 10 enteros y 2 decimales")
        BigDecimal price,

        @NotNull(message = "El stock inicial es obligatorio")
        @Min(value = 0, message = "El stock inicial no puede ser negativo")
        Integer stock,

        @NotNull(message = "El stock mínimo es obligatorio")
        @Min(value = 0, message = "El stock mínimo no puede ser negativo")
        Integer minStock,

        @Size(max = 500, message = "La URL de la imagen no debe exceder 500 caracteres")
        String imageUrl
) {
}
