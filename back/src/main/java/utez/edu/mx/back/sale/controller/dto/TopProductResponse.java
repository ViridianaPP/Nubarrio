package utez.edu.mx.back.sale.controller.dto;

import java.math.BigDecimal;

public record TopProductResponse(
        Long productId,
        String productName,
        long quantity,
        BigDecimal total
) {
}
