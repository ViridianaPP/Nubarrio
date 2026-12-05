package utez.edu.mx.back.order.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.order.controller.dto.DeliveryCodeRequest;
import utez.edu.mx.back.order.controller.dto.OrderResponse;
import utez.edu.mx.back.order.controller.dto.OrderSummaryResponse;
import utez.edu.mx.back.order.controller.dto.UpdateOrderStatusRequest;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.service.StoreOrderService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

@RestController
@RequestMapping("/api/orders/store")
@RequiredArgsConstructor
public class StoreOrderController {

    private final StoreOrderService storeOrderService;

    @GetMapping
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<PageResponse<OrderSummaryResponse>> findAll(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(storeOrderService.findStoreOrders(principal.getId(), status, page, size),
                "Pedidos obtenidos correctamente");
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<OrderResponse> findById(@AuthenticationPrincipal UserPrincipal principal,
                                               @PathVariable Long id) {
        return ApiResponse.ok(storeOrderService.findStoreOrder(principal.getId(), id), "Pedido obtenido correctamente");
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<OrderResponse> updateStatus(@AuthenticationPrincipal UserPrincipal principal,
                                                   @PathVariable Long id,
                                                   @Valid @RequestBody UpdateOrderStatusRequest request) {
        return ApiResponse.ok(storeOrderService.updateStatus(principal.getId(), id, request),
                "Estado del pedido actualizado correctamente");
    }

    @PostMapping("/delivery/preview")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<OrderResponse> previewDelivery(@AuthenticationPrincipal UserPrincipal principal,
                                                      @Valid @RequestBody DeliveryCodeRequest request) {
        return ApiResponse.ok(storeOrderService.previewDelivery(principal.getId(), request),
                "Pedido listo para entregarse");
    }

    @PostMapping("/delivery")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<OrderResponse> confirmDelivery(@AuthenticationPrincipal UserPrincipal principal,
                                                      @Valid @RequestBody DeliveryCodeRequest request) {
        return ApiResponse.ok(storeOrderService.confirmDelivery(principal.getId(), request),
                "Pedido entregado correctamente");
    }
}
