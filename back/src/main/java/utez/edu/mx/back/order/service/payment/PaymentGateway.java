package utez.edu.mx.back.order.service.payment;

/**
 * Pasarela de pago con tarjeta. La implementación actual es {@link SimulatedPaymentGateway}; para usar una pasarela
 * real basta con registrar otro bean que implemente esta interfaz.
 */
public interface PaymentGateway {

    /**
     * Intenta cobrar el monto indicado. Un rechazo del banco se devuelve como resultado, no como excepción.
     * Las implementaciones nunca deben registrar en logs el número completo de la tarjeta ni el CVV.
     */
    PaymentResult charge(PaymentCharge charge);
}
