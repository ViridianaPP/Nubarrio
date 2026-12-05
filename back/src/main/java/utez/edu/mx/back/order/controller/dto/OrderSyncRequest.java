package utez.edu.mx.back.order.controller.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Lote de pedidos capturados sin conexión. Cada pedido se valida de forma individual para que uno inválido no impida
 * sincronizar los demás.
 */
public record OrderSyncRequest(
        @NotEmpty(message = "Debes enviar al menos un pedido")
        @Size(max = 50, message = "Solo se pueden sincronizar 50 pedidos por lote")
        List<CreateOrderRequest> orders
) {
}
