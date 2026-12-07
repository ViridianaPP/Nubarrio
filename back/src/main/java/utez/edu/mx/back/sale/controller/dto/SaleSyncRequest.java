package utez.edu.mx.back.sale.controller.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Lote de ventas capturadas sin conexión. Cada venta se valida y registra por separado: una venta inválida se
 * rechaza sin afectar a las demás, por eso los elementos no se validan con {@code @Valid} aquí.
 */
public record SaleSyncRequest(
        @NotEmpty(message = "Debes enviar al menos una venta")
        @Size(max = 100, message = "Solo se pueden sincronizar 100 ventas por lote")
        List<SaleRequest> sales
) {
}
