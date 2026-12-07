package utez.edu.mx.back.sale.controller.dto;

import utez.edu.mx.back.sale.model.SalePaymentMethod;
import utez.edu.mx.back.sale.model.SaleStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record SaleResponse(
        Long id,
        long saleNumber,
        String clientSaleId,
        Long storeId,
        Long sellerId,
        String sellerName,
        List<SaleItemResponse> items,
        BigDecimal total,
        SalePaymentMethod paymentMethod,
        BigDecimal amountReceived,
        BigDecimal change,
        SaleStatus status,
        boolean offline,
        LocalDateTime clientCreatedAt,
        LocalDateTime soldAt,
        boolean stockConflict,
        String conflictDetail,
        String cancelReason,
        LocalDateTime cancelledAt,
        Long cancelledById,
        LocalDateTime createdAt
) {
}
