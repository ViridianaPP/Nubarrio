package utez.edu.mx.back.sale.repository;

import java.math.BigDecimal;

public record TopProductRow(Long productId, String productName, long quantity, BigDecimal total) {
}
