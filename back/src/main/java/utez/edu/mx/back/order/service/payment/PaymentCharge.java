package utez.edu.mx.back.order.service.payment;

import java.math.BigDecimal;

public record PaymentCharge(Long orderId, BigDecimal amount, String currency, CardDetails card) {
}
