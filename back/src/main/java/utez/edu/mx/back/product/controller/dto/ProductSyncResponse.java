package utez.edu.mx.back.product.controller.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ProductSyncResponse(
        LocalDateTime serverTime,
        List<ProductResponse> products
) {
}
