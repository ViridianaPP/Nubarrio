package utez.edu.mx.back.order.controller.dto;

public record OrderPaymentResult(
        boolean approved,
        String message,
        OrderResponse order
) {
}
