package utez.edu.mx.back.order.controller.dto;

import utez.edu.mx.back.order.model.DeliveryType;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.model.PaymentMethod;
import utez.edu.mx.back.order.model.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record OrderSummaryResponse(
        Long id,
        String clientOrderId,
        Long storeId,
        String storeName,
        Long customerId,
        String customerName,
        OrderStatus status,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        DeliveryType deliveryType,
        BigDecimal total,
        int itemCount,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
