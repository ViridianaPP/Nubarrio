package utez.edu.mx.back.order.service;

import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.order.model.DeliveryType;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderStatus;

import java.util.List;

import static utez.edu.mx.back.order.model.OrderStatus.CANCELLED;
import static utez.edu.mx.back.order.model.OrderStatus.CONFIRMED;
import static utez.edu.mx.back.order.model.OrderStatus.DELIVERED;
import static utez.edu.mx.back.order.model.OrderStatus.OUT_FOR_DELIVERY;
import static utez.edu.mx.back.order.model.OrderStatus.PENDING_CONFIRMATION;
import static utez.edu.mx.back.order.model.OrderStatus.PREPARING;
import static utez.edu.mx.back.order.model.OrderStatus.READY_FOR_PICKUP;
import static utez.edu.mx.back.order.model.OrderStatus.REJECTED;

/**
 * Única fuente de verdad de las transiciones de estado de un pedido. Cada transición indica el estado de origen, el
 * de destino, quién puede ejecutarla y, si aplica, la modalidad de entrega a la que se limita.
 *
 * <pre>
 * (creación) ──CASH──► CONFIRMED            (creación) ──sin stock──► REJECTED
 * (creación) ──ONLINE─► PENDING_CONFIRMATION ──PAYMENT──► CONFIRMED
 * PENDING_CONFIRMATION | CONFIRMED ──SELLER (motivo)──► REJECTED
 * PENDING_CONFIRMATION | CONFIRMED ──CUSTOMER──► CANCELLED
 * CONFIRMED ──SELLER──► PREPARING
 * PREPARING ──SELLER──► READY_FOR_PICKUP (PICKUP) ──DELIVERY_SCAN──► DELIVERED
 * PREPARING ──SELLER──► OUT_FOR_DELIVERY (DELIVERY) ──DELIVERY_SCAN──► DELIVERED
 * PREPARING | READY_FOR_PICKUP | OUT_FOR_DELIVERY ──SELLER (motivo)──► CANCELLED
 * </pre>
 */
public final class OrderStateMachine {

    private record Transition(OrderStatus from, OrderStatus to, OrderActor actor, DeliveryType deliveryType) {

        boolean matches(OrderStatus fromStatus, OrderStatus toStatus) {
            return from == fromStatus && to == toStatus;
        }
    }

    private static final List<Transition> TRANSITIONS = List.of(
            new Transition(PENDING_CONFIRMATION, CONFIRMED, OrderActor.PAYMENT, null),
            new Transition(PENDING_CONFIRMATION, REJECTED, OrderActor.SELLER, null),
            new Transition(CONFIRMED, REJECTED, OrderActor.SELLER, null),
            new Transition(PENDING_CONFIRMATION, CANCELLED, OrderActor.CUSTOMER, null),
            new Transition(CONFIRMED, CANCELLED, OrderActor.CUSTOMER, null),
            new Transition(CONFIRMED, PREPARING, OrderActor.SELLER, null),
            new Transition(PREPARING, READY_FOR_PICKUP, OrderActor.SELLER, DeliveryType.PICKUP),
            new Transition(PREPARING, OUT_FOR_DELIVERY, OrderActor.SELLER, DeliveryType.DELIVERY),
            new Transition(PREPARING, CANCELLED, OrderActor.SELLER, null),
            new Transition(READY_FOR_PICKUP, CANCELLED, OrderActor.SELLER, null),
            new Transition(OUT_FOR_DELIVERY, CANCELLED, OrderActor.SELLER, null),
            new Transition(READY_FOR_PICKUP, DELIVERED, OrderActor.DELIVERY_SCAN, DeliveryType.PICKUP),
            new Transition(OUT_FOR_DELIVERY, DELIVERED, OrderActor.DELIVERY_SCAN, DeliveryType.DELIVERY)
    );

    private OrderStateMachine() {
    }

    /**
     * Valida que el actor pueda llevar el pedido al estado indicado según su estado actual y su modalidad.
     *
     * @throws ConflictException si la transición no está permitida
     */
    public static void validate(Order order, OrderStatus target, OrderActor actor) {
        OrderStatus current = order.getStatus();
        if (current == target) {
            throw new ConflictException("El pedido ya está en estado '" + current.getLabel() + "'");
        }
        if (current.isFinal()) {
            throw new ConflictException("El pedido ya está en estado '" + current.getLabel()
                    + "' y no admite más cambios");
        }
        List<Transition> candidates = TRANSITIONS.stream().filter(t -> t.matches(current, target)).toList();
        Transition byActor = candidates.stream().filter(t -> t.actor() == actor).findFirst().orElse(null);
        if (byActor == null) {
            throw new ConflictException(actorMessage(current, target, actor, !candidates.isEmpty()));
        }
        if (byActor.deliveryType() != null && byActor.deliveryType() != order.getDeliveryType()) {
            throw new ConflictException(order.getDeliveryType() == DeliveryType.PICKUP
                    ? "El pedido es para recoger en tienda: no puede enviarse a domicilio"
                    : "El pedido es a domicilio: no puede marcarse como listo para recoger");
        }
    }

    /** Rechazar o cancelar requiere motivo, salvo cuando el cliente cancela su propio pedido. */
    public static boolean requiresReason(OrderStatus target, OrderActor actor) {
        return target == REJECTED || (target == CANCELLED && actor == OrderActor.SELLER);
    }

    private static String actorMessage(OrderStatus current, OrderStatus target, OrderActor actor,
                                       boolean existsForOtherActor) {
        if (target == DELIVERED && actor == OrderActor.SELLER) {
            return "Para marcar el pedido como entregado escanea el código QR o captura el código de respaldo del cliente";
        }
        if (target == CONFIRMED && current == PENDING_CONFIRMATION) {
            return "El pedido se confirmará automáticamente cuando el cliente complete el pago en línea";
        }
        if (target == CANCELLED && actor == OrderActor.CUSTOMER) {
            return "Ya no puedes cancelar el pedido porque está '" + current.getLabel()
                    + "'. Comunícate con la tienda";
        }
        if (target == CANCELLED && actor == OrderActor.SELLER && existsForOtherActor) {
            return "El pedido está '" + current.getLabel() + "': recházalo en lugar de cancelarlo";
        }
        if (target == REJECTED && actor == OrderActor.SELLER) {
            return "El pedido ya está '" + current.getLabel() + "': cancélalo en lugar de rechazarlo";
        }
        return "No se puede cambiar el pedido de '" + current.getLabel() + "' a '" + target.getLabel() + "'";
    }
}
