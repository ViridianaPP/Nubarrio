package utez.edu.mx.back.order.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.order.controller.dto.CancelOrderRequest;
import utez.edu.mx.back.order.controller.dto.CreateOrderRequest;
import utez.edu.mx.back.order.controller.dto.OrderPaymentResult;
import utez.edu.mx.back.order.controller.dto.OrderQrResponse;
import utez.edu.mx.back.order.controller.dto.OrderResponse;
import utez.edu.mx.back.order.controller.dto.OrderSummaryResponse;
import utez.edu.mx.back.order.controller.dto.OrderSyncRequest;
import utez.edu.mx.back.order.controller.dto.OrderSyncResult;
import utez.edu.mx.back.order.controller.dto.OrderSyncStatus;
import utez.edu.mx.back.order.controller.dto.PaymentRequest;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.service.OrderCreationService;
import utez.edu.mx.back.order.service.OrderPaymentService;
import utez.edu.mx.back.order.service.OrderService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderCreationService orderCreationService;
    private final OrderService orderService;
    private final OrderPaymentService orderPaymentService;

    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<OrderResponse> create(@AuthenticationPrincipal UserPrincipal principal,
                                             @Valid @RequestBody CreateOrderRequest request) {
        OrderSyncResult result = orderCreationService.create(principal.getId(), request);
        if (result.result() == OrderSyncStatus.DUPLICATE) {
            return ApiResponse.ok(result.order(), result.message());
        }
        return ApiResponse.created(result.order(), result.message());
    }

    @PostMapping("/sync")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<List<OrderSyncResult>> sync(@AuthenticationPrincipal UserPrincipal principal,
                                                   @Valid @RequestBody OrderSyncRequest request) {
        return ApiResponse.ok(orderCreationService.sync(principal.getId(), request), "Pedidos sincronizados");
    }

    @GetMapping
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<PageResponse<OrderSummaryResponse>> findAll(
            @RequestParam(required = false) Long storeId,
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(orderService.findAll(storeId, status, page, size), "Pedidos obtenidos correctamente");
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<PageResponse<OrderSummaryResponse>> findMine(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(orderService.findMine(principal.getId(), status, page, size),
                "Pedidos obtenidos correctamente");
    }

    @GetMapping("/my/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<OrderResponse> findMineById(@AuthenticationPrincipal UserPrincipal principal,
                                                   @PathVariable Long id) {
        return ApiResponse.ok(orderService.findMineById(principal.getId(), id), "Pedido obtenido correctamente");
    }

    @GetMapping("/my/{id}/qr")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<OrderQrResponse> getMyQr(@AuthenticationPrincipal UserPrincipal principal,
                                                @PathVariable Long id) {
        return ApiResponse.ok(orderService.getMyQr(principal.getId(), id), "Código QR obtenido correctamente");
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<OrderResponse> cancel(@AuthenticationPrincipal UserPrincipal principal,
                                             @PathVariable Long id,
                                             @Valid @RequestBody(required = false) CancelOrderRequest request) {
        return ApiResponse.ok(orderService.cancelMine(principal.getId(), id, request == null ? null : request.reason()),
                "Pedido cancelado correctamente");
    }

    @PostMapping("/{id}/payments")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<OrderResponse> pay(@AuthenticationPrincipal UserPrincipal principal,
                                          @PathVariable Long id,
                                          @Valid @RequestBody PaymentRequest request) {
        OrderPaymentResult result = orderPaymentService.pay(principal.getId(), id, request);
        if (!result.approved()) {
            // 402: el pago se registró como rechazado; el pedido sigue pendiente y puede reintentarse
            return ApiResponse.error(HttpStatus.PAYMENT_REQUIRED, result.message(), result.order());
        }
        return ApiResponse.ok(result.order(), result.message());
    }
}
