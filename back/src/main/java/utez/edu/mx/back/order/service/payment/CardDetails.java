package utez.edu.mx.back.order.service.payment;

/**
 * Tarjeta ya validada y normalizada (solo dígitos). Existe únicamente en memoria durante el cobro.
 */
public record CardDetails(String number, int expMonth, int expYear, String cvv, String holderName) {

    public String last4() {
        return number.substring(number.length() - 4);
    }

    @Override
    public String toString() {
        return "CardDetails[number=****" + last4() + ", cvv=***]";
    }
}
