package utez.edu.mx.back.category.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.category.controller.dto.CategoryRequest;
import utez.edu.mx.back.category.controller.dto.CategoryResponse;
import utez.edu.mx.back.category.controller.dto.PublicCategoryResponse;
import utez.edu.mx.back.category.model.Category;
import utez.edu.mx.back.category.repository.CategoryRepository;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.product.repository.ProductRepository;
import utez.edu.mx.back.utils.PageResponse;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    @Transactional(readOnly = true)
    public PageResponse<CategoryResponse> findAll(Boolean active, String search, int page, int size) {
        String searchPattern = isBlank(search) ? null : "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "name"));
        return PageResponse.from(categoryRepository.search(active, searchPattern, pageable),
                CategoryMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public List<PublicCategoryResponse> findAllActive() {
        return categoryRepository.findByActiveTrueOrderByNameAsc().stream()
                .map(CategoryMapper::toPublicResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public CategoryResponse findById(Long id) {
        return CategoryMapper.toResponse(getCategory(id));
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw new ConflictException("Ya existe una categoría con ese nombre");
        }
        Category category = Category.builder()
                .name(name)
                .description(trimToNull(request.description()))
                .active(true)
                .build();
        return CategoryMapper.toResponse(categoryRepository.saveAndFlush(category));
    }

    @Transactional
    public CategoryResponse update(Long id, CategoryRequest request) {
        Category category = getCategory(id);
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new ConflictException("Ya existe una categoría con ese nombre");
        }
        category.setName(name);
        category.setDescription(trimToNull(request.description()));
        return CategoryMapper.toResponse(categoryRepository.saveAndFlush(category));
    }

    @Transactional
    public CategoryResponse updateStatus(Long id, boolean active) {
        Category category = getCategory(id);
        category.setActive(active);
        return CategoryMapper.toResponse(categoryRepository.saveAndFlush(category));
    }

    @Transactional
    public void delete(Long id) {
        Category category = getCategory(id);
        if (productRepository.existsByCategoryId(id)) {
            throw new ConflictException("No se puede eliminar una categoría con productos asociados");
        }
        categoryRepository.delete(category);
        categoryRepository.flush();
    }

    @Transactional(readOnly = true)
    public Category getActiveCategory(Long id) {
        Category category = getCategory(id);
        if (!category.isActive()) {
            throw new BadRequestException("La categoría seleccionada no está activa");
        }
        return category;
    }

    private Category getCategory(Long id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró la categoría con id " + id));
    }

    private String trimToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
