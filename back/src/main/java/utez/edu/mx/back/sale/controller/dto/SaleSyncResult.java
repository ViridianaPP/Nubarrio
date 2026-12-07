package utez.edu.mx.back.sale.controller.dto;

public record SaleSyncResult(
        String clientSaleId,
        SaleSyncStatus result,
        String message,
        SaleResponse sale
) {
}
