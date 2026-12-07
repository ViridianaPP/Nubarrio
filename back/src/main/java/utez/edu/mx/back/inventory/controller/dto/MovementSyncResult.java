package utez.edu.mx.back.inventory.controller.dto;

public record MovementSyncResult(
        String clientOperationId,
        MovementSyncStatus result,
        String message,
        InventoryMovementResponse movement
) {
}
