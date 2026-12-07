package utez.edu.mx.back.sale.controller.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record SaleItemRequest(
        @NotNull(message = "El producto es obligatorio")
        Long productId,

        @NotNull(message = "La cantidad es obligatoria")
        @Min(value = 1, message = "La cantidad debe ser mayor a 0")
        @Max(value = 10000, message = "La cantidad máxima por producto es 10000")
        Integer quantity,

        /* Precio cobrado en el dispositivo. Obligatorio solo en ventas offline; en línea se usa el del servidor. */
        @DecimalMin(value = "0.01", message = "El precio unitario debe ser mayor a 0")
        @Digits(integer = 10, fraction = 2, message = "El precio unitario debe tener máximo 10 enteros y 2 decimales")
        BigDecimal unitPrice
) {
}
