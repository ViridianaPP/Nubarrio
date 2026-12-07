package utez.edu.mx.back.inventory.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.inventory.controller.dto.InventoryMovementResponse;
import utez.edu.mx.back.inventory.controller.dto.MovementRequest;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncRequest;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncResult;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncStatus;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.service.InventoryService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/inventory")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryService inventoryService;

    @GetMapping("/movements")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<PageResponse<InventoryMovementResponse>> findMovements(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(inventoryService.findMovements(principal.getId(), productId, type, from, to, page, size),
                "Movimientos obtenidos correctamente");
    }

    @PostMapping("/movements")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<InventoryMovementResponse> createMovement(@AuthenticationPrincipal UserPrincipal principal,
                                                                 @Valid @RequestBody MovementRequest request) {
        MovementSyncResult result = inventoryService.createManualMovement(principal.getId(), request);
        if (result.result() == MovementSyncStatus.DUPLICATE) {
            return ApiResponse.ok(result.movement(), result.message());
        }
        return ApiResponse.created(result.movement(), result.message());
    }

    @PostMapping("/movements/sync")
    @PreAuthorize("hasRole('SELLER')")
    public ApiResponse<List<MovementSyncResult>> syncMovements(@AuthenticationPrincipal UserPrincipal principal,
                                                               @Valid @RequestBody MovementSyncRequest request) {
        return ApiResponse.ok(inventoryService.syncManualMovements(principal.getId(), request),
                "Movimientos sincronizados");
    }
}
