package utez.edu.mx.back.order.service.payment;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Pasarela de pruebas (sandbox): la tarjeta 4000000000000002 siempre es rechazada; cualquier otra tarjeta válida
 * (por ejemplo 4242424242424242) es aprobada.
 */
@Slf4j
@Component
public class SimulatedPaymentGateway implements PaymentGateway {

    static final String DECLINED_CARD = "4000000000000002";

    @Override
    public PaymentResult charge(PaymentCharge charge) {
        CardDetails card = charge.card();
        if (DECLINED_CARD.equals(card.number())) {
            log.info("Simulated payment declined for order {}", charge.orderId());
            return PaymentResult.declined(card.last4(), "La tarjeta fue rechazada por el banco emisor");
        }
        String reference = "SIM-" + UUID.randomUUID();
        log.info("Simulated payment approved for order {} with reference {}", charge.orderId(), reference);
        return PaymentResult.approved(reference, card.last4());
    }
}
