package utez.edu.mx.back.sale.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.sale.controller.dto.SaleRequest;
import utez.edu.mx.back.sale.controller.dto.SaleResponse;
import utez.edu.mx.back.sale.controller.dto.SaleSyncRequest;
import utez.edu.mx.back.sale.controller.dto.SaleSyncResult;
import utez.edu.mx.back.sale.controller.dto.SaleSyncStatus;
import utez.edu.mx.back.sale.service.SaleService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.utils.ApiResponse;

import java.util.List;

@RestController
@RequestMapping("/api/sales")
@RequiredArgsConstructor
public class SaleController {

    private final SaleService saleService;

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
}
