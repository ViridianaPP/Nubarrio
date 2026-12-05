package utez.edu.mx.back.order.service.payment;

/**
 * Respuesta de la pasarela de pago.
 *
 * @param approved  si el cargo fue aprobado
 * @param reference referencia del cargo aprobado (nula si fue rechazado)
 * @param cardLast4 últimos 4 dígitos de la tarjeta
 * @param message   mensaje para el cliente
 */
public record PaymentResult(boolean approved, String reference, String cardLast4, String message) {

    public static PaymentResult approved(String reference, String cardLast4) {
        return new PaymentResult(true, reference, cardLast4, "Pago aprobado");
    }

    public static PaymentResult declined(String cardLast4, String message) {
        return new PaymentResult(false, null, cardLast4, message);
    }
}
