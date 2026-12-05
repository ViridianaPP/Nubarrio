package utez.edu.mx.back.sale.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.sale.controller.dto.CancelSaleRequest;
import utez.edu.mx.back.sale.controller.dto.SaleListResponse;
import utez.edu.mx.back.sale.controller.dto.SaleRequest;
import utez.edu.mx.back.sale.controller.dto.SaleResponse;
import utez.edu.mx.back.sale.controller.dto.SaleSyncRequest;
import utez.edu.mx.back.sale.controller.dto.SaleSyncResult;
import utez.edu.mx.back.sale.controller.dto.SaleSyncStatus;
import utez.edu.mx.back.sale.controller.dto.SalesSummaryResponse;
import utez.edu.mx.back.sale.model.SaleStatus;
import utez.edu.mx.back.sale.service.SaleService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/sales")
@RequiredArgsConstructor
public class SaleController {

    private final SaleService saleService;

    @GetMapping
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<PageResponse<SaleListResponse>> findAll(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestParam(required = false) SaleStatus status,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(saleService.findSales(principal.getId(), from, to, status, page, size),
                "Ventas obtenidas correctamente");
    }

    @GetMapping("/summary")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<SalesSummaryResponse> summary(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to) {
        return ApiResponse.ok(saleService.summarize(principal.getId(), from, to),
                "Resumen de ventas obtenido correctamente");
    }

    @GetMapping("/conflicts")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<PageResponse<SaleListResponse>> findConflicts(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(saleService.findConflicts(principal.getId(), page, size),
                "Ventas con conflicto obtenidas correctamente");
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<SaleResponse> findById(@AuthenticationPrincipal UserPrincipal principal,
                                              @PathVariable Long id) {
        return ApiResponse.ok(saleService.findSale(principal.getId(), id), "Venta obtenida correctamente");
    }

    @PostMapping
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<SaleResponse> create(@AuthenticationPrincipal UserPrincipal principal,
                                            @Valid @RequestBody SaleRequest request) {
        SaleSyncResult result = saleService.registerSale(principal.getId(), request);
        if (result.result() == SaleSyncStatus.DUPLICATE) {
            return ApiResponse.ok(result.sale(), result.message());
        }
        return ApiResponse.created(result.sale(), result.message());
    }

    @PostMapping("/sync")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<List<SaleSyncResult>> sync(@AuthenticationPrincipal UserPrincipal principal,
                                                  @Valid @RequestBody SaleSyncRequest request) {
        return ApiResponse.ok(saleService.syncSales(principal.getId(), request), "Ventas sincronizadas");
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<SaleResponse> cancel(@AuthenticationPrincipal UserPrincipal principal,
                                            @PathVariable Long id,
                                            @Valid @RequestBody CancelSaleRequest request) {
        return ApiResponse.ok(saleService.cancelSale(principal.getId(), id, request), "Venta cancelada correctamente");
    }
}
