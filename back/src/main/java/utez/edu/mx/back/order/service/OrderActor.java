package utez.edu.mx.back.order.service;

/**
 * Quién origina un cambio de estado. Además de los roles, distingue los cambios que solo pueden ocurrir por un
 * proceso concreto: la aprobación del pago y el escaneo del código QR al entregar.
 */
public enum OrderActor {
    CUSTOMER,
    SELLER,
    PAYMENT,
    DELIVERY_SCAN
}
