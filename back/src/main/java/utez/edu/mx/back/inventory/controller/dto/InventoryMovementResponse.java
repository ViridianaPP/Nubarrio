package utez.edu.mx.back.inventory.controller.dto;

import utez.edu.mx.back.inventory.model.MovementType;

import java.time.LocalDateTime;

public record InventoryMovementResponse(
        Long id,
        Long productId,
        String productName,
        MovementType type,
        int quantity,
        int previousStock,
        int newStock,
        String reason,
        String referenceType,
        Long referenceId,
        String clientOperationId,
        Long createdById,
        String createdByName,
        LocalDateTime createdAt
) {
}
