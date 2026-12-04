package utez.edu.mx.back.store.controller.dto;

import utez.edu.mx.back.store.model.StoreStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminStoreResponse(
        Long id,
        String name,
        String description,
        String phone,
        String address,
        Double latitude,
        Double longitude,
        String logoUrl,
        String openingHours,
        StoreStatus status,
        String suspensionReason,
        boolean pickupEnabled,
        boolean deliveryEnabled,
        BigDecimal deliveryFee,
        StoreOwnerResponse owner,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
