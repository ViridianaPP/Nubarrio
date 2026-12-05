package utez.edu.mx.back.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.service.InventoryService;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.service.NotificationService;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderItem;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.model.OrderStatusHistory;
import utez.edu.mx.back.order.model.PaymentMethod;
import utez.edu.mx.back.order.model.PaymentStatus;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.user.model.User;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Aplica los cambios de estado de un pedido: valida la transición con {@link OrderStateMachine}, ejecuta sus efectos
 * (códigos QR, liberación de stock, reembolso, datos de entrega), registra el historial y notifica al otro actor.
 * Todo ocurre dentro de la transacción del llamador, que debe tener el pedido bloqueado.
 */
@Component
@RequiredArgsConstructor
public class OrderLifecycle {

    public static final String REFERENCE_ORDER = "ORDER";
    private static final int NOTE_MAX_LENGTH = 500;

    private final InventoryService inventoryService;
    private final NotificationService notificationService;
    private final OrderCodeGenerator codeGenerator;

    @Transactional(propagation = Propagation.MANDATORY)
    public void changeStatus(Order order, OrderStatus target, OrderActor actor, User changedBy, String note) {
        OrderStateMachine.validate(order, target, actor);
        String reason = truncate(note);
        if (OrderStateMachine.requiresReason(target, actor) && reason == null) {
            throw new BadRequestException("El motivo es obligatorio para rechazar o cancelar un pedido");
        }
        OrderStatus previous = order.getStatus();
        boolean refunded = false;
        order.setStatus(target);
        switch (target) {
            case CONFIRMED -> codeGenerator.assignCodes(order);
            case REJECTED, CANCELLED -> {
                order.setStatusReason(reason);
                releaseStock(order, changedBy);
                if (order.getPaymentStatus() == PaymentStatus.PAID) {
                    order.setPaymentStatus(PaymentStatus.REFUNDED);
                    refunded = true;
                }
            }
            case DELIVERED -> {
                LocalDateTime now = LocalDateTime.now();
                order.setQrUsedAt(now);
                order.setDeliveredAt(now);
                order.setDeliveredBy(changedBy);
                if (order.getPaymentMethod() == PaymentMethod.CASH) {
                    order.setPaymentStatus(PaymentStatus.PAID);
                }
            }
            default -> {
                // PREPARING, READY_FOR_PICKUP y OUT_FOR_DELIVERY no tienen efectos adicionales
            }
        }
        recordHistory(order, previous, target, changedBy, reason);
        notifyChange(order, actor, reason, refunded);
    }

    /** Registra en el historial el estado con el que se creó el pedido. */
    public void recordCreation(Order order, User customer, String note) {
        recordHistory(order, null, order.getStatus(), customer, note);
    }

    private void releaseStock(Order order, User changedBy) {
        List<OrderItem> items = order.getItems();
        Map<Long, Product> locked = inventoryService.lockProducts(order.getStore().getId(),
                        items.stream().map(item -> item.getProduct().getId()).toList())
                .stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
        String reason = (order.getStatus() == OrderStatus.REJECTED ? "Pedido rechazado #" : "Pedido cancelado #")
                + order.getId();
        for (OrderItem item : items) {
            inventoryService.applyMovement(locked.get(item.getProduct().getId()), MovementType.ORDER_RELEASE,
                    item.getQuantity(), reason, InventoryMovement.REFERENCE_ORDER, order.getId(), changedBy);
        }
    }

    private void recordHistory(Order order, OrderStatus from, OrderStatus to, User changedBy, String note) {
        order.addHistory(OrderStatusHistory.builder()
                .fromStatus(from)
                .toStatus(to)
                .changedBy(changedBy)
                .note(note)
                .build());
    }

    private void notifyChange(Order order, OrderActor actor, String reason, boolean refunded) {
        Long customerId = order.getCustomer().getId();
        Long sellerId = order.getStore().getOwner().getId();
        String storeName = order.getStore().getName();
        Long id = order.getId();
        String refundNote = refunded ? " Se reembolsará tu pago de $" + order.getTotal().toPlainString() + "." : "";
        switch (order.getStatus()) {
            case CONFIRMED -> notify(sellerId, NotificationType.ORDER_CONFIRMED, "Pedido pagado",
                    "El pedido #" + id + " fue pagado en línea y está confirmado. Total $"
                            + order.getTotal().toPlainString(), id);
            case PREPARING -> notify(customerId, NotificationType.ORDER_PREPARING, "Tu pedido está en preparación",
                    storeName + " está preparando tu pedido #" + id, id);
            case READY_FOR_PICKUP -> notify(customerId, NotificationType.ORDER_READY, "Tu pedido está listo",
                    "Tu pedido #" + id + " está listo para recoger en " + storeName
                            + ". Presenta tu código QR al llegar", id);
            case OUT_FOR_DELIVERY -> notify(customerId, NotificationType.ORDER_OUT_FOR_DELIVERY,
                    "Tu pedido va en camino", "El pedido #" + id + " salió de " + storeName
                            + " hacia tu domicilio. Ten a la mano tu código QR", id);
            case DELIVERED -> notify(customerId, NotificationType.ORDER_DELIVERED, "Pedido entregado",
                    "Tu pedido #" + id + " de " + storeName + " fue entregado. ¡Gracias por tu compra!", id);
            case REJECTED -> notify(customerId, NotificationType.ORDER_REJECTED, "Tu pedido fue rechazado",
                    storeName + " rechazó tu pedido #" + id + ". Motivo: " + reason + "." + refundNote, id);
            case CANCELLED -> {
                if (actor == OrderActor.CUSTOMER) {
                    notify(sellerId, NotificationType.ORDER_CANCELLED, "Pedido cancelado por el cliente",
                            "El cliente canceló el pedido #" + id + (reason == null ? "" : ". Motivo: " + reason), id);
                } else {
                    notify(customerId, NotificationType.ORDER_CANCELLED, "Tu pedido fue cancelado",
                            storeName + " canceló tu pedido #" + id + ". Motivo: " + reason + "." + refundNote, id);
                }
            }
            default -> {
                // PENDING_CONFIRMATION no se alcanza por transición
            }
        }
    }

    private void notify(Long recipientId, NotificationType type, String title, String message, Long orderId) {
        notificationService.notify(recipientId, type, title, message, REFERENCE_ORDER, orderId);
    }

    private String truncate(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > NOTE_MAX_LENGTH ? trimmed.substring(0, NOTE_MAX_LENGTH) : trimmed;
    }
}
