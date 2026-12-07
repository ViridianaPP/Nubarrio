package utez.edu.mx.back.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.order.controller.dto.DeliveryCodeRequest;
import utez.edu.mx.back.order.controller.dto.OrderResponse;
import utez.edu.mx.back.order.controller.dto.OrderSummaryResponse;
import utez.edu.mx.back.order.controller.dto.UpdateOrderStatusRequest;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.repository.OrderRepository;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.service.StoreService;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.utils.PageResponse;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Optional;

/**
 * Consultas y acciones del vendedor sobre los pedidos de su tienda. Un pedido de otra tienda responde 404.
 */
@Service
@RequiredArgsConstructor
public class StoreOrderService {

    private final OrderRepository orderRepository;
    private final StoreService storeService;
    private final UserRepository userRepository;
    private final OrderLifecycle lifecycle;

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> findStoreOrders(Long sellerId, OrderStatus status, int page, int size) {
        Store store = storeService.getOwnedStore(sellerId);
        return PageResponse.from(orderRepository.search(store.getId(), status, OrderService.newestFirst(page, size)),
                OrderMapper::toSummary);
    }

    @Transactional(readOnly = true)
    public OrderResponse findStoreOrder(Long sellerId, Long orderId) {
        Store store = storeService.getOwnedStore(sellerId);
        return OrderMapper.toResponse(orderRepository.findByIdAndStoreId(orderId, store.getId())
                .orElseThrow(() -> OrderService.notFound(orderId)));
    }

    @Transactional
    public OrderResponse updateStatus(Long sellerId, Long orderId, UpdateOrderStatusRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        Order order = orderRepository.lockByIdAndStoreId(orderId, store.getId())
                .orElseThrow(() -> OrderService.notFound(orderId));
        lifecycle.changeStatus(order, request.status(), OrderActor.SELLER, userRepository.getReferenceById(sellerId),
                request.reason());
        return OrderMapper.toResponse(orderRepository.saveAndFlush(order));
    }

    /** Muestra el pedido que corresponde al código sin modificarlo, con las mismas validaciones que la entrega. */
    @Transactional(readOnly = true)
    public OrderResponse previewDelivery(Long sellerId, DeliveryCodeRequest request) {
        Store store = storeService.getOwnedStore(sellerId);
        return OrderMapper.toResponse(findDeliverable(store.getId(), DeliveryCode.from(request), false));
    }

    /** Marca como entregado el pedido que corresponde al código. Un código solo puede usarse una vez. */
    @Transactional
    public OrderResponse confirmDelivery(Long sellerId, DeliveryCodeRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        DeliveryCode code = DeliveryCode.from(request);
        Order order = findDeliverable(store.getId(), code, true);
        lifecycle.changeStatus(order, OrderStatus.DELIVERED, OrderActor.DELIVERY_SCAN,
                userRepository.getReferenceById(sellerId),
                code.qr() ? "Entregado con código QR" : "Entregado con código de respaldo");
        return OrderMapper.toResponse(orderRepository.saveAndFlush(order));
    }

    private Order findDeliverable(Long storeId, DeliveryCode code, boolean lock) {
        Optional<Order> found;
        if (code.qr()) {
            found = lock ? orderRepository.lockByQrTokenAndStoreId(code.value(), storeId)
                    : orderRepository.findByQrTokenAndStoreId(code.value(), storeId);
        } else {
            found = lock ? orderRepository.lockByBackupCodeAndStoreId(code.value(), storeId)
                    : orderRepository.findByBackupCodeAndStoreId(code.value(), storeId);
        }
        // La búsqueda en BD puede no distinguir mayúsculas (collation de MySQL): se confirma en tiempo constante.
        // Un código de otra tienda responde igual que uno inexistente para no revelar que existe.
        Order order = found
                .filter(candidate -> constantTimeEquals(code.qr() ? candidate.getQrToken() : candidate.getBackupCode(),
                        code.value()))
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró un pedido de tu tienda con ese código"));
        if (order.getQrUsedAt() != null) {
            throw new ConflictException("Este código ya fue utilizado");
        }
        if (!OrderStatus.DELIVERABLE.contains(order.getStatus())) {
            throw new ConflictException("El pedido #" + order.getId() + " no está listo para entregarse (estado: '"
                    + order.getStatus().getLabel() + "')");
        }
        return order;
    }

    private static boolean constantTimeEquals(String stored, String provided) {
        return stored != null && MessageDigest.isEqual(stored.getBytes(StandardCharsets.UTF_8),
                provided.getBytes(StandardCharsets.UTF_8));
    }

    private record DeliveryCode(boolean qr, String value) {

        static DeliveryCode from(DeliveryCodeRequest request) {
            if (request.qrToken() != null && !request.qrToken().isBlank()) {
                return new DeliveryCode(true, request.qrToken().trim());
            }
            String backupCode = OrderCodeGenerator.normalizeBackupCode(request.backupCode());
            if (backupCode == null || backupCode.isEmpty()) {
                throw new BadRequestException("Escanea el código QR o captura el código de respaldo del cliente");
            }
            return new DeliveryCode(false, backupCode);
        }
    }
}
