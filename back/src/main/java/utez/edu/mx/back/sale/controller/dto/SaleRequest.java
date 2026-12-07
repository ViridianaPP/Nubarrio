package utez.edu.mx.back.sale.controller.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import utez.edu.mx.back.sale.model.SalePaymentMethod;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record SaleRequest(
        @NotBlank(message = "El identificador de la venta es obligatorio")
        @Pattern(regexp = "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
                message = "El identificador de la venta debe ser un UUID válido")
        String clientSaleId,

        /* true si la venta se realizó sin conexión y se está sincronizando. Por defecto false. */
        Boolean offline,

        /* Fecha en que el dispositivo registró la venta (UTC). Obligatoria en ventas offline. */
        LocalDateTime clientCreatedAt,

        /* Por defecto CASH. */
        SalePaymentMethod paymentMethod,

        @NotNull(message = "El monto recibido es obligatorio")
        @DecimalMin(value = "0.00", message = "El monto recibido no puede ser negativo")
        @Digits(integer = 10, fraction = 2, message = "El monto recibido debe tener máximo 10 enteros y 2 decimales")
        BigDecimal amountReceived,

        @NotEmpty(message = "La venta debe tener al menos un producto")
        @Size(max = 100, message = "La venta no puede tener más de 100 productos")
        List<@Valid @NotNull(message = "El producto de la venta no puede estar vacío") SaleItemRequest> items
) {
}
