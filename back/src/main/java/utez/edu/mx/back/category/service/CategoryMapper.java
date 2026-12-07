package utez.edu.mx.back.category.service;

import utez.edu.mx.back.category.controller.dto.CategoryResponse;
import utez.edu.mx.back.category.controller.dto.PublicCategoryResponse;
import utez.edu.mx.back.category.model.Category;

public final class CategoryMapper {

    private CategoryMapper() {
    }

    public static CategoryResponse toResponse(Category category) {
        return new CategoryResponse(
                category.getId(),
                category.getName(),
                category.getDescription(),
                category.isActive(),
                category.getCreatedAt(),
                category.getUpdatedAt()
        );
    }

    public static PublicCategoryResponse toPublicResponse(Category category) {
        return new PublicCategoryResponse(
                category.getId(),
                category.getName(),
                category.getDescription()
        );
    }
}
