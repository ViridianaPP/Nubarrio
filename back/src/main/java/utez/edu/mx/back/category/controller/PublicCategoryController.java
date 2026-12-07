package utez.edu.mx.back.category.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.category.controller.dto.PublicCategoryResponse;
import utez.edu.mx.back.category.service.CategoryService;
import utez.edu.mx.back.utils.ApiResponse;

import java.util.List;

@RestController
@RequestMapping("/api/public/categories")
@RequiredArgsConstructor
public class PublicCategoryController {

    private final CategoryService categoryService;

    @GetMapping
    public ApiResponse<List<PublicCategoryResponse>> findAll() {
        return ApiResponse.ok(categoryService.findAllActive(), "Categorías obtenidas correctamente");
    }
}
