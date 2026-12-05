package utez.edu.mx.back.order.controller.dto;

import utez.edu.mx.back.order.model.DeliveryType;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.model.PaymentMethod;
import utez.edu.mx.back.order.model.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Detalle del pedido para el cliente dueño y para el vendedor de la tienda. Nunca incluye el token del QR ni el código
 * de respaldo: el cliente los obtiene en {@code GET /api/orders/my/{id}/qr}.
 */
public record OrderResponse(
        Long id,
        String clientOrderId,
        Long storeId,
        String storeName,
        String storeAddress,
        String storePhone,
        Long customerId,
        String customerName,
        OrderStatus status,
        String statusReason,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        String paymentReference,
        String cardLast4,
        DeliveryType deliveryType,
        Double deliveryLatitude,
        Double deliveryLongitude,
        String deliveryAddress,
        String deliveryReferencePhotoUrl,
        String deliveryNotes,
        String contactPhone,
        BigDecimal subtotal,
        BigDecimal deliveryFee,
        BigDecimal total,
        List<OrderItemResponse> items,
        List<StockIssueResponse> stockIssues,
        List<OrderStatusHistoryResponse> history,
        boolean qrAvailable,
        LocalDateTime qrUsedAt,
        LocalDateTime deliveredAt,
        String deliveredByName,
        LocalDateTime clientCreatedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
