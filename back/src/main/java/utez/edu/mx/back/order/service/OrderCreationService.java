package utez.edu.mx.back.order.service;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ForbiddenException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.service.InventoryService;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.service.NotificationService;
import utez.edu.mx.back.order.controller.dto.CreateOrderRequest;
import utez.edu.mx.back.order.controller.dto.OrderItemRequest;
import utez.edu.mx.back.order.controller.dto.OrderSyncRequest;
import utez.edu.mx.back.order.controller.dto.OrderSyncResult;
import utez.edu.mx.back.order.controller.dto.OrderSyncStatus;
import utez.edu.mx.back.order.model.DeliveryType;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderItem;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.model.PaymentMethod;
import utez.edu.mx.back.order.model.PaymentStatus;
import utez.edu.mx.back.order.repository.OrderRepository;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.service.StoreService;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Registra los pedidos de los clientes. Cada pedido se procesa en su propia transacción y es idempotente por
 * {@code clientOrderId}: repetirlo devuelve el pedido existente sin volver a reservar existencias.
 */
@Slf4j
@Service
public class OrderCreationService {

    static final String STOCK_REJECTION_REASON =
            "Algunos productos no tienen existencias suficientes o ya no están disponibles. "
                    + "Modifica tu pedido e intenta de nuevo";

    private final OrderRepository orderRepository;
    private final StoreService storeService;
    private final InventoryService inventoryService;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final OrderLifecycle lifecycle;
    private final OrderCodeGenerator codeGenerator;
    private final Validator validator;
    private final TransactionTemplate orderTransaction;
    private final TransactionTemplate readTransaction;

    public OrderCreationService(OrderRepository orderRepository,
                                StoreService storeService,
                                InventoryService inventoryService,
                                UserRepository userRepository,
                                NotificationService notificationService,
                                OrderLifecycle lifecycle,
                                OrderCodeGenerator codeGenerator,
                                Validator validator,
                                PlatformTransactionManager transactionManager) {
        this.orderRepository = orderRepository;
        this.storeService = storeService;
        this.inventoryService = inventoryService;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.lifecycle = lifecycle;
        this.codeGenerator = codeGenerator;
        this.validator = validator;
        this.orderTransaction = new TransactionTemplate(transactionManager);
        this.orderTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.readTransaction = new TransactionTemplate(transactionManager);
        this.readTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.readTransaction.setReadOnly(true);
    }

    /**
     * Registra un pedido en su propia transacción. Si falta stock el pedido se guarda como REJECTED con el detalle por
     * producto y no se reserva nada.
     *
     * @return resultado CONFIRMED, PENDING_PAYMENT, REJECTED o DUPLICATE con el pedido
     */
    public OrderSyncResult create(Long customerId, CreateOrderRequest request) {
        String clientOrderId = request.clientOrderId().trim();
        try {
            return orderTransaction.execute(status -> createInTransaction(customerId, request, clientOrderId));
        } catch (DataIntegrityViolationException ex) {
            // Otra petición registró el mismo clientOrderId en paralelo: se responde como duplicado.
            return readTransaction.execute(status -> findDuplicate(customerId, clientOrderId))
                    .orElseThrow(() -> ex);
        }
    }

    /**
     * Sincroniza un lote de pedidos capturados sin conexión. Cada pedido se procesa en su propia transacción: uno
     * rechazado o inválido no afecta a los demás.
     */
    public List<OrderSyncResult> sync(Long customerId, OrderSyncRequest request) {
        List<OrderSyncResult> results = new ArrayList<>(request.orders().size());
        for (CreateOrderRequest order : request.orders()) {
            results.add(syncOrder(customerId, order));
        }
        return results;
    }

    private OrderSyncResult syncOrder(Long customerId, CreateOrderRequest request) {
        String clientOrderId = request == null ? null : trimToNull(request.clientOrderId());
        try {
            if (request == null) {
                throw new BadRequestException("El pedido está vacío");
            }
            Set<ConstraintViolation<CreateOrderRequest>> violations = validator.validate(request);
            if (!violations.isEmpty()) {
                throw new BadRequestException(violations.stream()
                        .map(ConstraintViolation::getMessage)
                        .sorted(Comparator.naturalOrder())
                        .findFirst()
                        .orElse("El pedido tiene datos inválidos"));
            }
            return create(customerId, request);
        } catch (BadRequestException | ResourceNotFoundException | ConflictException | ForbiddenException ex) {
            return new OrderSyncResult(clientOrderId, OrderSyncStatus.INVALID, ex.getMessage(), null);
        } catch (RuntimeException ex) {
            log.error("Unexpected error syncing order {}", clientOrderId, ex);
            return new OrderSyncResult(clientOrderId, OrderSyncStatus.INVALID,
                    "Ocurrió un error interno al procesar el pedido", null);
        }
    }

    private OrderSyncResult createInTransaction(Long customerId, CreateOrderRequest request, String clientOrderId) {
        Optional<OrderSyncResult> duplicate = findDuplicate(customerId, clientOrderId);
        if (duplicate.isPresent()) {
            return duplicate.get();
        }
        Store store = storeService.getAvailableStore(request.storeId());
        validateDelivery(store, request);
        Map<Long, Integer> quantities = mergeQuantities(request);
        Map<Long, Product> products = inventoryService.lockProducts(store.getId(), quantities.keySet()).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
        User customer = userRepository.getReferenceById(customerId);

        boolean delivery = request.deliveryType() == DeliveryType.DELIVERY;
        Order order = Order.builder()
                .clientOrderId(clientOrderId)
                .store(store)
                .customer(customer)
                .paymentMethod(request.paymentMethod())
                .paymentStatus(PaymentStatus.PENDING)
                .deliveryType(request.deliveryType())
                .deliveryLatitude(delivery ? request.deliveryLatitude() : null)
                .deliveryLongitude(delivery ? request.deliveryLongitude() : null)
                .deliveryAddress(delivery ? trimToNull(request.deliveryAddress()) : null)
                .deliveryReferencePhotoUrl(delivery ? trimToNull(request.deliveryReferencePhotoUrl()) : null)
                .deliveryNotes(trimToNull(request.deliveryNotes()))
                .contactPhone(request.contactPhone().trim())
                .clientCreatedAt(request.clientCreatedAt())
                .build();

        boolean missingStock = false;
        BigDecimal subtotal = BigDecimal.ZERO;
        for (Map.Entry<Long, Integer> entry : quantities.entrySet()) {
            Product product = products.get(entry.getKey());
            int quantity = entry.getValue();
            Integer available = null;
            if (!product.isActive() || product.isDeleted()) {
                available = 0;
            } else if (product.getStock() < quantity) {
                available = product.getStock();
            }
            missingStock |= available != null;
            BigDecimal itemSubtotal = product.getPrice().multiply(BigDecimal.valueOf(quantity))
                    .setScale(2, RoundingMode.HALF_UP);
            subtotal = subtotal.add(itemSubtotal);
            order.addItem(OrderItem.builder()
                    .product(product)
                    .productName(product.getName())
                    .unitPrice(product.getPrice())
                    .quantity(quantity)
                    .subtotal(itemSubtotal)
                    .availableQuantity(available)
                    .build());
        }
        BigDecimal deliveryFee = delivery ? store.getDeliveryFee() : BigDecimal.ZERO;
        order.setSubtotal(subtotal.setScale(2, RoundingMode.HALF_UP));
        order.setDeliveryFee(deliveryFee.setScale(2, RoundingMode.HALF_UP));
        order.setTotal(order.getSubtotal().add(order.getDeliveryFee()));

        if (missingStock) {
            order.setStatus(OrderStatus.REJECTED);
            order.setStatusReason(STOCK_REJECTION_REASON);
        } else if (request.paymentMethod() == PaymentMethod.CASH) {
            order.setStatus(OrderStatus.CONFIRMED);
            codeGenerator.assignCodes(order);
        } else {
            order.setStatus(OrderStatus.PENDING_CONFIRMATION);
        }
        lifecycle.recordCreation(order, customer, order.getStatusReason());
        Order saved = orderRepository.saveAndFlush(order);

        if (!missingStock) {
            for (OrderItem item : saved.getItems()) {
                inventoryService.applyMovement(products.get(item.getProduct().getId()), MovementType.ORDER_RESERVE,
                        -item.getQuantity(), "Pedido #" + saved.getId(), InventoryMovement.REFERENCE_ORDER,
                        saved.getId(), customer);
            }
        }
        return notifyCreation(saved);
    }

    private OrderSyncResult notifyCreation(Order order) {
        Long id = order.getId();
        Long customerId = order.getCustomer().getId();
        Long sellerId = order.getStore().getOwner().getId();
        String total = order.getTotal().toPlainString();
        String modality = order.getDeliveryType() == DeliveryType.DELIVERY ? "a domicilio" : "para recoger en tienda";
        return switch (order.getStatus()) {
            case REJECTED -> {
                notify(customerId, NotificationType.ORDER_REJECTED, "Tu pedido no pudo confirmarse",
                        STOCK_REJECTION_REASON, id);
                yield result(order, OrderSyncStatus.REJECTED, STOCK_REJECTION_REASON);
            }
            case CONFIRMED -> {
                notify(sellerId, NotificationType.NEW_ORDER, "Nuevo pedido",
                        "Recibiste el pedido #" + id + " " + modality + " por $" + total + " (pago en efectivo)", id);
                notify(customerId, NotificationType.ORDER_CONFIRMED, "Pedido confirmado",
                        "Tu pedido #" + id + " en " + order.getStore().getName() + " fue confirmado. Total $" + total,
                        id);
                yield result(order, OrderSyncStatus.CONFIRMED, "Pedido confirmado correctamente");
            }
            default -> {
                notify(sellerId, NotificationType.NEW_ORDER, "Nuevo pedido pendiente de pago",
                        "Recibiste el pedido #" + id + " " + modality + " por $" + total
                                + ". Se confirmará cuando el cliente pague en línea", id);
                notify(customerId, NotificationType.ORDER_RECEIVED, "Pedido recibido",
                        "Completa el pago en línea de $" + total + " para confirmar tu pedido #" + id, id);
                yield result(order, OrderSyncStatus.PENDING_PAYMENT,
                        "Pedido registrado. Completa el pago en línea para confirmarlo");
            }
        };
    }

    private Optional<OrderSyncResult> findDuplicate(Long customerId, String clientOrderId) {
        return orderRepository.findByClientOrderId(clientOrderId)
                .map(existing -> {
                    if (!existing.getCustomer().getId().equals(customerId)) {
                        throw new ConflictException("El identificador del pedido ya fue utilizado");
                    }
                    return result(existing, OrderSyncStatus.DUPLICATE, "El pedido ya había sido registrado");
                });
    }

    private void validateDelivery(Store store, CreateOrderRequest request) {
        if (request.deliveryType() == DeliveryType.PICKUP) {
            if (!store.isPickupEnabled()) {
                throw new BadRequestException("La tienda no permite recoger pedidos en tienda");
            }
            return;
        }
        if (!store.isDeliveryEnabled()) {
            throw new BadRequestException("La tienda no ofrece entrega a domicilio");
        }
        if (request.deliveryLatitude() == null || request.deliveryLongitude() == null) {
            throw new BadRequestException("Para entrega a domicilio debes indicar la ubicación (latitud y longitud)");
        }
        if (trimToNull(request.deliveryAddress()) == null) {
            throw new BadRequestException("Para entrega a domicilio debes indicar la dirección");
        }
    }

    /** Suma las cantidades de un mismo producto repetido en el pedido, conservando el orden de captura. */
    private Map<Long, Integer> mergeQuantities(CreateOrderRequest request) {
        Map<Long, Integer> quantities = new LinkedHashMap<>();
        for (OrderItemRequest item : request.items()) {
            quantities.merge(item.productId(), item.quantity(), Integer::sum);
        }
        if (quantities.values().stream().anyMatch(quantity -> quantity > 999)) {
            throw new BadRequestException("La cantidad máxima por producto es 999");
        }
        return quantities;
    }

    private void notify(Long recipientId, NotificationType type, String title, String message, Long orderId) {
        notificationService.notify(recipientId, type, title, message, OrderLifecycle.REFERENCE_ORDER, orderId);
    }

    private OrderSyncResult result(Order order, OrderSyncStatus status, String message) {
        return new OrderSyncResult(order.getClientOrderId(), status, message, OrderMapper.toResponse(order));
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
