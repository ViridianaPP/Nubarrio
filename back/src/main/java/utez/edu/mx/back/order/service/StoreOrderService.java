package utez.edu.mx.back.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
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
}
