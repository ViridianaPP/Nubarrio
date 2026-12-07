package utez.edu.mx.back.product.controller.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ProductResponse(
        Long id,
        Long storeId,
        Long categoryId,
        String categoryName,
        String barcode,
        String name,
        String description,
        BigDecimal price,
        int stock,
        int minStock,
        boolean lowStock,
        String imageUrl,
        boolean active,
        boolean deleted,
        Long version,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
