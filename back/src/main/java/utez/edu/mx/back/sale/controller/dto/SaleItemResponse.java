package utez.edu.mx.back.sale.controller.dto;

import java.math.BigDecimal;

public record SaleItemResponse(
        Long id,
        Long productId,
        String productName,
        String barcode,
        BigDecimal unitPrice,
        int quantity,
        BigDecimal subtotal,
        int stockDeducted
) {
}
