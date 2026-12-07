package utez.edu.mx.back.order.service;

import utez.edu.mx.back.order.controller.dto.OrderItemResponse;
import utez.edu.mx.back.order.controller.dto.OrderResponse;
import utez.edu.mx.back.order.controller.dto.OrderStatusHistoryResponse;
import utez.edu.mx.back.order.controller.dto.OrderSummaryResponse;
import utez.edu.mx.back.order.controller.dto.StockIssueResponse;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderItem;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.model.OrderStatusHistory;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.user.model.User;

public final class OrderMapper {

    private OrderMapper() {
    }

    public static OrderResponse toResponse(Order order) {
        Store store = order.getStore();
        User customer = order.getCustomer();
        return new OrderResponse(
                order.getId(),
                order.getClientOrderId(),
                store.getId(),
                store.getName(),
                store.getAddress(),
                store.getPhone(),
                customer.getId(),
                fullName(customer),
                order.getStatus(),
                order.getStatusReason(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getPaymentReference(),
                order.getCardLast4(),
                order.getDeliveryType(),
                order.getDeliveryLatitude(),
                order.getDeliveryLongitude(),
                order.getDeliveryAddress(),
                order.getDeliveryReferencePhotoUrl(),
                order.getDeliveryNotes(),
                order.getContactPhone(),
                order.getSubtotal(),
                order.getDeliveryFee(),
                order.getTotal(),
                order.getItems().stream().map(OrderMapper::toItemResponse).toList(),
                order.getItems().stream()
                        .filter(item -> item.getAvailableQuantity() != null)
                        .map(OrderMapper::toStockIssue)
                        .toList(),
                order.getStatusHistory().stream().map(OrderMapper::toHistoryResponse).toList(),
                isQrAvailable(order),
                order.getQrUsedAt(),
                order.getDeliveredAt(),
                fullName(order.getDeliveredBy()),
                order.getClientCreatedAt(),
                order.getCreatedAt(),
                order.getUpdatedAt()
        );
    }

    public static OrderSummaryResponse toSummary(Order order) {
        return new OrderSummaryResponse(
                order.getId(),
                order.getClientOrderId(),
                order.getStore().getId(),
                order.getStore().getName(),
                order.getCustomer().getId(),
                fullName(order.getCustomer()),
                order.getStatus(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getDeliveryType(),
                order.getTotal(),
                order.getItems().stream().mapToInt(OrderItem::getQuantity).sum(),
                order.getCreatedAt(),
                order.getUpdatedAt()
        );
    }

    /** El QR está disponible mientras el pedido está en curso, tiene códigos asignados y no se ha usado. */
    public static boolean isQrAvailable(Order order) {
        return OrderStatus.QR_ACTIVE.contains(order.getStatus())
                && order.getQrToken() != null
                && order.getQrUsedAt() == null;
    }

    private static OrderItemResponse toItemResponse(OrderItem item) {
        return new OrderItemResponse(
                item.getId(),
                item.getProduct().getId(),
                item.getProductName(),
                item.getUnitPrice(),
                item.getQuantity(),
                item.getSubtotal()
        );
    }

    private static StockIssueResponse toStockIssue(OrderItem item) {
        return new StockIssueResponse(
                item.getProduct().getId(),
                item.getProductName(),
                item.getQuantity(),
                item.getAvailableQuantity()
        );
    }

    private static OrderStatusHistoryResponse toHistoryResponse(OrderStatusHistory history) {
        User changedBy = history.getChangedBy();
        return new OrderStatusHistoryResponse(
                history.getFromStatus(),
                history.getToStatus(),
                changedBy == null ? null : changedBy.getId(),
                fullName(changedBy),
                history.getNote(),
                history.getCreatedAt()
        );
    }

    private static String fullName(User user) {
        return user == null ? null : user.getName() + " " + user.getLastName();
    }
}
