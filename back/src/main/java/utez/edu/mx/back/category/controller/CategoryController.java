package utez.edu.mx.back.category.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.category.controller.dto.CategoryRequest;
import utez.edu.mx.back.category.controller.dto.CategoryResponse;
import utez.edu.mx.back.category.controller.dto.UpdateCategoryStatusRequest;
import utez.edu.mx.back.category.service.CategoryService;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryService categoryService;

    @GetMapping
    @PreAuthorize("hasRole(\'SUPERADMIN\')")
    public ApiResponse<PageResponse<CategoryResponse>> findAll(
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(categoryService.findAll(active, search, page, size), "Categorías obtenidas correctamente");
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole(\'SUPERADMIN\')")
    public ApiResponse<CategoryResponse> findById(@PathVariable Long id) {
        return ApiResponse.ok(categoryService.findById(id), "Categoría obtenida correctamente");
    }

    @PostMapping
    @PreAuthorize("hasRole(\'SUPERADMIN\')")
    public ApiResponse<CategoryResponse> create(@Valid @RequestBody CategoryRequest request) {
        return ApiResponse.created(categoryService.create(request), "Categoría creada correctamente");
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole(\'SUPERADMIN\')")
    public ApiResponse<CategoryResponse> update(@PathVariable Long id, @Valid @RequestBody CategoryRequest request) {
        return ApiResponse.ok(categoryService.update(id, request), "Categoría actualizada correctamente");
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole(\'SUPERADMIN\')")
    public ApiResponse<CategoryResponse> updateStatus(@PathVariable Long id,
                                                      @Valid @RequestBody UpdateCategoryStatusRequest request) {
        CategoryResponse category = categoryService.updateStatus(id, request.active());
        String message = category.active() ? "Categoría activada correctamente" : "Categoría desactivada correctamente";
        return ApiResponse.ok(category, message);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole(\'SUPERADMIN\')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        categoryService.delete(id);
        return ApiResponse.ok("Categoría eliminada correctamente");
    }
}
