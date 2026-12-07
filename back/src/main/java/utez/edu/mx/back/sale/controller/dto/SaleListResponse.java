package utez.edu.mx.back.sale.controller.dto;

import utez.edu.mx.back.sale.model.SalePaymentMethod;
import utez.edu.mx.back.sale.model.SaleStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Venta sin el detalle de productos, para listados paginados. */
public record SaleListResponse(
        Long id,
        long saleNumber,
        String clientSaleId,
        Long sellerId,
        String sellerName,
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
        LocalDateTime createdAt
) {
}
