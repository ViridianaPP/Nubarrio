package utez.edu.mx.back.order.model;

import java.util.EnumSet;
import java.util.Set;

public enum OrderStatus {
    PENDING_CONFIRMATION("Pendiente de confirmación"),
    CONFIRMED("Confirmado"),
    PREPARING("En preparación"),
    READY_FOR_PICKUP("Listo para recoger"),
    OUT_FOR_DELIVERY("En camino"),
    DELIVERED("Entregado"),
    REJECTED("Rechazado"),
    CANCELLED("Cancelado");

    /** Estados en los que el pedido sigue en curso y tiene un código QR vigente. */
    public static final Set<OrderStatus> QR_ACTIVE = EnumSet.of(CONFIRMED, PREPARING, READY_FOR_PICKUP, OUT_FOR_DELIVERY);

    /** Estados en los que el pedido puede entregarse escaneando el código QR. */
    public static final Set<OrderStatus> DELIVERABLE = EnumSet.of(READY_FOR_PICKUP, OUT_FOR_DELIVERY);

    private final String label;

    OrderStatus(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    public boolean isFinal() {
        return this == DELIVERED || this == REJECTED || this == CANCELLED;
    }
}
