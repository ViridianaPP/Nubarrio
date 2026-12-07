package utez.edu.mx.back.product.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.product.controller.dto.CreateProductRequest;
import utez.edu.mx.back.product.controller.dto.ProductResponse;
import utez.edu.mx.back.product.controller.dto.ProductSyncResponse;
import utez.edu.mx.back.product.controller.dto.UpdateProductRequest;
import utez.edu.mx.back.product.service.ProductService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    @GetMapping
    @PreAuthorize("hasRole(\'SELLER\')")
    public ApiResponse<PageResponse<ProductResponse>> findAll(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) Boolean lowStock,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(productService.findMine(principal.getId(), search, categoryId, active, lowStock, page, size),
                "Productos obtenidos correctamente");
    }

    @GetMapping("/low-stock")
    @PreAuthorize("hasRole(\'SELLER\')")
    public ApiResponse<List<ProductResponse>> findLowStock(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(productService.findMyLowStock(principal.getId()),
                "Productos con stock bajo obtenidos correctamente");
    }

    @GetMapping("/sync")
    @PreAuthorize("hasRole(\'SELLER\')")
    public ApiResponse<ProductSyncResponse> sync(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime since) {
        return ApiResponse.ok(productService.syncMine(principal.getId(), since), "Productos sincronizados correctamente");
    }

    @GetMapping("/barcode/{code}")
    @PreAuthorize("hasRole(\'SELLER\')")
    public ApiResponse<ProductResponse> findByBarcode(@AuthenticationPrincipal UserPrincipal principal,
                                                      @PathVariable String code) {
        return ApiResponse.ok(productService.findMineByBarcode(principal.getId(), code), "Producto obtenido correctamente");
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole(\'SELLER\')")
    public ApiResponse<ProductResponse> findById(@AuthenticationPrincipal UserPrincipal principal,
                                                 @PathVariable Long id) {
        return ApiResponse.ok(productService.findMineById(principal.getId(), id), "Producto obtenido correctamente");
    }

    @PostMapping
    @PreAuthorize("hasRole(\'SELLER\')")
    public ApiResponse<ProductResponse> create(@AuthenticationPrincipal UserPrincipal principal,
                                               @Valid @RequestBody CreateProductRequest request) {
        return ApiResponse.created(productService.create(principal.getId(), request), "Producto creado correctamente");
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole(\'SELLER\')")
    public ApiResponse<ProductResponse> update(@AuthenticationPrincipal UserPrincipal principal,
                                               @PathVariable Long id,
                                               @Valid @RequestBody UpdateProductRequest request) {
        return ApiResponse.ok(productService.update(principal.getId(), id, request), "Producto actualizado correctamente");
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole(\'SELLER\')")
    public ApiResponse<Void> delete(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        productService.delete(principal.getId(), id);
        return ApiResponse.ok("Producto eliminado correctamente");
    }
}
