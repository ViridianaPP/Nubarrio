package utez.edu.mx.back.order.controller.dto;

import utez.edu.mx.back.order.model.OrderStatus;

import java.time.LocalDateTime;

public record OrderStatusHistoryResponse(
        OrderStatus fromStatus,
        OrderStatus toStatus,
        Long changedById,
        String changedByName,
        String note,
        LocalDateTime createdAt
) {
}
