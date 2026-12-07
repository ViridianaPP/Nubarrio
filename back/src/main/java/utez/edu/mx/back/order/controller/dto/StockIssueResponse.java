package utez.edu.mx.back.order.controller.dto;

public record StockIssueResponse(
        Long productId,
        String name,
        int requested,
        int available
) {
}
