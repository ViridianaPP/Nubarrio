package utez.edu.mx.back.order.controller.dto;

public record OrderSyncResult(
        String clientOrderId,
        OrderSyncStatus result,
        String message,
        OrderResponse order
) {
}
