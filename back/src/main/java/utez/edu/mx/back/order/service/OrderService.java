package utez.edu.mx.back.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.order.controller.dto.OrderQrResponse;
import utez.edu.mx.back.order.controller.dto.OrderResponse;
import utez.edu.mx.back.order.controller.dto.OrderSummaryResponse;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.repository.OrderRepository;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.utils.PageResponse;

/**
 * Consultas y acciones del cliente sobre sus propios pedidos (un pedido de otro cliente responde 404) y supervisión
 * del SUPERADMIN.
 */
@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final OrderLifecycle lifecycle;

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> findMine(Long customerId, OrderStatus status, int page, int size) {
        return PageResponse.from(orderRepository.searchByCustomer(customerId, status, newestFirst(page, size)),
                OrderMapper::toSummary);
    }

    @Transactional(readOnly = true)
    public OrderResponse findMineById(Long customerId, Long orderId) {
        return OrderMapper.toResponse(orderRepository.findByIdAndCustomerId(orderId, customerId)
                .orElseThrow(() -> notFound(orderId)));
    }

    @Transactional(readOnly = true)
    public OrderQrResponse getMyQr(Long customerId, Long orderId) {
        Order order = orderRepository.findByIdAndCustomerId(orderId, customerId)
                .orElseThrow(() -> notFound(orderId));
        if (!OrderMapper.isQrAvailable(order)) {
            throw new ConflictException(order.getStatus() == OrderStatus.PENDING_CONFIRMATION
                    ? "El código QR estará disponible cuando el pedido sea confirmado"
                    : "El código QR no está disponible porque el pedido está '" + order.getStatus().getLabel() + "'");
        }
        return new OrderQrResponse(order.getQrToken(), order.getBackupCode());
    }

    /** Supervisión del SUPERADMIN: todos los pedidos, filtrables por tienda y estado. Nunca incluye el QR. */
    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> findAll(Long storeId, OrderStatus status, int page, int size) {
        return PageResponse.from(orderRepository.search(storeId, status, newestFirst(page, size)),
                OrderMapper::toSummary);
    }

    @Transactional
    public OrderResponse cancelMine(Long customerId, Long orderId, String reason) {
        Order order = orderRepository.lockByIdAndCustomerId(orderId, customerId)
                .orElseThrow(() -> notFound(orderId));
        lifecycle.changeStatus(order, OrderStatus.CANCELLED, OrderActor.CUSTOMER,
                userRepository.getReferenceById(customerId), reason);
        return OrderMapper.toResponse(orderRepository.saveAndFlush(order));
    }

    static PageRequest newestFirst(int page, int size) {
        return PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
    }

    static ResourceNotFoundException notFound(Long orderId) {
        return new ResourceNotFoundException("No se encontró el pedido con id " + orderId);
    }
}
