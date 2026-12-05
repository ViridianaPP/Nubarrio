package utez.edu.mx.back.inventory.service;

import utez.edu.mx.back.inventory.controller.dto.InventoryMovementResponse;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.user.model.User;

public final class InventoryMapper {

    private InventoryMapper() {
    }

    public static InventoryMovementResponse toResponse(InventoryMovement movement) {
        User createdBy = movement.getCreatedBy();
        return new InventoryMovementResponse(
                movement.getId(),
                movement.getProduct().getId(),
                movement.getProduct().getName(),
                movement.getType(),
                movement.getQuantity(),
                movement.getPreviousStock(),
                movement.getNewStock(),
                movement.getReason(),
                movement.getReferenceType(),
                movement.getReferenceId(),
                movement.getClientOperationId(),
                createdBy == null ? null : createdBy.getId(),
                createdBy == null ? null : createdBy.getName() + " " + createdBy.getLastName(),
                movement.getCreatedAt()
        );
    }
}
