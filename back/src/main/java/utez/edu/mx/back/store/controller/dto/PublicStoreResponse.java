package utez.edu.mx.back.store.controller.dto;

import java.math.BigDecimal;

public record PublicStoreResponse(
        Long id,
        String name,
        String description,
        String phone,
        String address,
        Double latitude,
        Double longitude,
        String logoUrl,
        String openingHours,
        boolean pickupEnabled,
        boolean deliveryEnabled,
        BigDecimal deliveryFee
) {
}
