package utez.edu.mx.back.sale.controller.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record SalesSummaryResponse(
        LocalDateTime from,
        LocalDateTime to,
        long salesCount,
        long posSalesCount,
        long deliveredOrdersCount,
        BigDecimal totalSold,
        BigDecimal averageTicket,
        List<TopProductResponse> topProducts
) {
}
