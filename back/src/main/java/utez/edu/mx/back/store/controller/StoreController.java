package utez.edu.mx.back.store.controller;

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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.store.controller.dto.AdminStoreResponse;
import utez.edu.mx.back.store.controller.dto.StoreRequest;
import utez.edu.mx.back.store.controller.dto.StoreResponse;
import utez.edu.mx.back.store.controller.dto.UpdateStoreStatusRequest;
import utez.edu.mx.back.store.model.StoreStatus;
import utez.edu.mx.back.store.service.StoreService;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

@RestController
@RequestMapping("/api/stores")
@RequiredArgsConstructor
public class StoreController {

    private final StoreService storeService;

    @PostMapping("/me")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<StoreResponse> createMyStore(@AuthenticationPrincipal UserPrincipal principal,
                                                    @Valid @RequestBody StoreRequest request) {
        return ApiResponse.created(storeService.createMyStore(principal.getId(), request), "Tienda creada correctamente");
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<StoreResponse> getMyStore(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(storeService.getMyStore(principal.getId()), "Tienda obtenida correctamente");
    }

    @PutMapping("/me")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<StoreResponse> updateMyStore(@AuthenticationPrincipal UserPrincipal principal,
                                                    @Valid @RequestBody StoreRequest request) {
        return ApiResponse.ok(storeService.updateMyStore(principal.getId(), request), "Tienda actualizada correctamente");
    }

    @GetMapping
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<PageResponse<AdminStoreResponse>> findAll(
            @RequestParam(required = false) StoreStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(storeService.findAll(status, search, page, size), "Tiendas obtenidas correctamente");
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<AdminStoreResponse> findById(@PathVariable Long id) {
        return ApiResponse.ok(storeService.findById(id), "Tienda obtenida correctamente");
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<AdminStoreResponse> updateStatus(@PathVariable Long id,
                                                        @Valid @RequestBody UpdateStoreStatusRequest request) {
        AdminStoreResponse store = storeService.updateStatus(id, request);
        String message = store.status() == StoreStatus.ACTIVE
                ? "Tienda activada correctamente"
                : "Tienda suspendida correctamente";
        return ApiResponse.ok(store, message);
    }
}
