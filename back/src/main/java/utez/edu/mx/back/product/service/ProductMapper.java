package utez.edu.mx.back.product.service;

import utez.edu.mx.back.product.controller.dto.ProductResponse;
import utez.edu.mx.back.product.controller.dto.PublicProductResponse;
import utez.edu.mx.back.product.model.Product;

public final class ProductMapper {

    private ProductMapper() {
    }

    public static ProductResponse toResponse(Product product) {
        return new ProductResponse(
                product.getId(),
                product.getStore().getId(),
                product.getCategory().getId(),
                product.getCategory().getName(),
                product.getBarcode(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                product.getStock(),
                product.getMinStock(),
                product.isLowStock(),
                product.getImageUrl(),
                product.isActive(),
                product.isDeleted(),
                product.getVersion(),
                product.getCreatedAt(),
                product.getUpdatedAt()
        );
    }

    public static PublicProductResponse toPublicResponse(Product product) {
        return new PublicProductResponse(
                product.getId(),
                product.getStore().getId(),
                product.getCategory().getId(),
                product.getCategory().getName(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                product.getStock(),
                product.isActive() && !product.isDeleted() && product.getStock() > 0,
                product.getImageUrl()
        );
    }
}
