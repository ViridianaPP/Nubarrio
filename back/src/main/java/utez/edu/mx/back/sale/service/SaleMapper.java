package utez.edu.mx.back.sale.service;

import utez.edu.mx.back.sale.controller.dto.SaleItemResponse;
import utez.edu.mx.back.sale.controller.dto.SaleListResponse;
import utez.edu.mx.back.sale.controller.dto.SaleResponse;
import utez.edu.mx.back.sale.model.Sale;
import utez.edu.mx.back.sale.model.SaleItem;
import utez.edu.mx.back.user.model.User;

public final class SaleMapper {

    private SaleMapper() {
    }

    public static SaleResponse toResponse(Sale sale) {
        User seller = sale.getSeller();
        User cancelledBy = sale.getCancelledBy();
        return new SaleResponse(
                sale.getId(),
                sale.getSaleNumber(),
                sale.getClientSaleId(),
                sale.getStore().getId(),
                seller.getId(),
                fullName(seller),
                sale.getItems().stream().map(SaleMapper::toItemResponse).toList(),
                sale.getTotal(),
                sale.getPaymentMethod(),
                sale.getAmountReceived(),
                sale.getChange(),
                sale.getStatus(),
                sale.isOffline(),
                sale.getClientCreatedAt(),
                sale.getSoldAt(),
                sale.isStockConflict(),
                sale.getConflictDetail(),
                sale.getCancelReason(),
                sale.getCancelledAt(),
                cancelledBy == null ? null : cancelledBy.getId(),
                sale.getCreatedAt()
        );
    }

    public static SaleListResponse toListResponse(Sale sale) {
        User seller = sale.getSeller();
        return new SaleListResponse(
                sale.getId(),
                sale.getSaleNumber(),
                sale.getClientSaleId(),
                seller.getId(),
                fullName(seller),
                sale.getTotal(),
                sale.getPaymentMethod(),
                sale.getAmountReceived(),
                sale.getChange(),
                sale.getStatus(),
                sale.isOffline(),
                sale.getClientCreatedAt(),
                sale.getSoldAt(),
                sale.isStockConflict(),
                sale.getConflictDetail(),
                sale.getCancelReason(),
                sale.getCancelledAt(),
                sale.getCreatedAt()
        );
    }

    private static SaleItemResponse toItemResponse(SaleItem item) {
        return new SaleItemResponse(
                item.getId(),
                item.getProduct().getId(),
                item.getProductName(),
                item.getBarcode(),
                item.getUnitPrice(),
                item.getQuantity(),
                item.getSubtotal(),
                item.getStockDeducted()
        );
    }

    private static String fullName(User user) {
        return user.getName() + " " + user.getLastName();
    }
}
