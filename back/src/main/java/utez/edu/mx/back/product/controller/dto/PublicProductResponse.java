package utez.edu.mx.back.product.controller.dto;

import java.math.BigDecimal;

public record PublicProductResponse(
        Long id,
        Long storeId,
        Long categoryId,
        String categoryName,
        String name,
        String description,
        BigDecimal price,
        int stock,
        boolean available,
        String imageUrl
) {
}
