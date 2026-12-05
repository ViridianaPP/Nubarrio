package utez.edu.mx.back.product.controller;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.product.controller.dto.PublicProductResponse;
import utez.edu.mx.back.product.service.ProductService;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicProductController {

    private final ProductService productService;

    @GetMapping("/stores/{storeId}/products")
    public ApiResponse<PageResponse<PublicProductResponse>> findByStore(
            @PathVariable Long storeId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(productService.findPublicByStore(storeId, search, categoryId, page, size),
                "Productos obtenidos correctamente");
    }

    @GetMapping("/products/{id}")
    public ApiResponse<PublicProductResponse> findById(@PathVariable Long id) {
        return ApiResponse.ok(productService.findPublicById(id), "Producto obtenido correctamente");
    }
}
