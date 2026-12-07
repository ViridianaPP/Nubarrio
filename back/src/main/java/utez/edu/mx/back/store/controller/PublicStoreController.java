package utez.edu.mx.back.store.controller;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.store.controller.dto.PublicStoreResponse;
import utez.edu.mx.back.store.service.StoreService;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

@RestController
@RequestMapping("/api/public/stores")
@RequiredArgsConstructor
public class PublicStoreController {

    private final StoreService storeService;

    @GetMapping
    public ApiResponse<PageResponse<PublicStoreResponse>> findAll(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(storeService.findPublic(search, page, size), "Tiendas obtenidas correctamente");
    }

    @GetMapping("/{id}")
    public ApiResponse<PublicStoreResponse> findById(@PathVariable Long id) {
        return ApiResponse.ok(storeService.findPublicById(id), "Tienda obtenida correctamente");
    }
}
