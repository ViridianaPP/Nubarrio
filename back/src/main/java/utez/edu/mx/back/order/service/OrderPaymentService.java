package utez.edu.mx.back.order.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.service.NotificationService;
import utez.edu.mx.back.order.controller.dto.OrderPaymentResult;
import utez.edu.mx.back.order.controller.dto.PaymentRequest;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.model.PaymentMethod;
import utez.edu.mx.back.order.model.PaymentStatus;
import utez.edu.mx.back.order.repository.OrderRepository;
import utez.edu.mx.back.order.service.payment.CardDetails;
import utez.edu.mx.back.order.service.payment.CardValidator;
import utez.edu.mx.back.order.service.payment.PaymentCharge;
import utez.edu.mx.back.order.service.payment.PaymentGateway;
import utez.edu.mx.back.order.service.payment.PaymentResult;
import utez.edu.mx.back.store.service.StoreService;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;

/**
 * Pago en línea de pedidos ONLINE pendientes de confirmación. Un pago aprobado confirma el pedido y genera su QR; un
 * rechazo deja el pedido pendiente para reintentar o cancelar.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OrderPaymentService {

    private static final String CURRENCY = "MXN";

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final StoreService storeService;
    private final NotificationService notificationService;
    private final PaymentGateway paymentGateway;
    private final OrderLifecycle lifecycle;

    @Transactional
    public OrderPaymentResult pay(Long customerId, Long orderId, PaymentRequest request) {
        Order order = orderRepository.lockByIdAndCustomerId(orderId, customerId)
                .orElseThrow(() -> OrderService.notFound(orderId));
        validatePayable(order);
        storeService.getAvailableStore(order.getStore().getId());
        CardDetails card = CardValidator.validate(request);

        PaymentResult result = paymentGateway.charge(new PaymentCharge(order.getId(), order.getTotal(), CURRENCY, card));
        order.setCardLast4(result.cardLast4());
        String total = order.getTotal().toPlainString();
        if (result.approved()) {
            User customer = userRepository.getReferenceById(customerId);
            order.setPaymentStatus(PaymentStatus.PAID);
            order.setPaymentReference(result.reference());
            lifecycle.changeStatus(order, OrderStatus.CONFIRMED, OrderActor.PAYMENT, customer,
                    "Pago en línea aprobado (" + result.reference() + ")");
            notificationService.notify(customerId, NotificationType.PAYMENT_APPROVED, "Pago aprobado",
                    "Tu pago de $" + total + " del pedido #" + orderId + " fue aprobado. Tu pedido está confirmado",
                    OrderLifecycle.REFERENCE_ORDER, orderId);
        } else {
            order.setPaymentStatus(PaymentStatus.FAILED);
            notificationService.notify(customerId, NotificationType.PAYMENT_FAILED, "Pago rechazado",
                    "El pago del pedido #" + orderId + " fue rechazado: " + result.message()
                            + ". Puedes intentar con otra tarjeta o cancelar el pedido",
                    OrderLifecycle.REFERENCE_ORDER, orderId);
        }
        log.info("Payment for order {} {}", orderId, result.approved() ? "approved" : "declined");
        String message = result.approved()
                ? "Pago aprobado. Tu pedido está confirmado"
                : "El pago fue rechazado: " + result.message();
        return new OrderPaymentResult(result.approved(), message,
                OrderMapper.toResponse(orderRepository.saveAndFlush(order)));
    }

    private void validatePayable(Order order) {
        if (order.getPaymentMethod() != PaymentMethod.ONLINE) {
            throw new ConflictException("Este pedido se paga en efectivo al recibirlo");
        }
        if (order.getPaymentStatus() == PaymentStatus.PAID || order.getPaymentStatus() == PaymentStatus.REFUNDED) {
            throw new ConflictException("El pedido ya fue pagado");
        }
        if (order.getStatus() != OrderStatus.PENDING_CONFIRMATION) {
            throw new ConflictException("El pedido no está pendiente de pago (estado: '"
                    + order.getStatus().getLabel() + "')");
        }
    }
}
