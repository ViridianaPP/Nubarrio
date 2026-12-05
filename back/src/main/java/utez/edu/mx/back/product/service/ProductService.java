package utez.edu.mx.back.product.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.category.model.Category;
import utez.edu.mx.back.category.service.CategoryService;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.service.InventoryService;
import utez.edu.mx.back.product.controller.dto.CreateProductRequest;
import utez.edu.mx.back.product.controller.dto.ProductResponse;
import utez.edu.mx.back.product.controller.dto.ProductSyncResponse;
import utez.edu.mx.back.product.controller.dto.PublicProductResponse;
import utez.edu.mx.back.product.controller.dto.UpdateProductRequest;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.product.repository.ProductRepository;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.service.StoreService;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.utils.PageResponse;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class ProductService {

    private static final String INITIAL_STOCK_REASON = "Inventario inicial";

    private final ProductRepository productRepository;
    private final StoreService storeService;
    private final CategoryService categoryService;
    private final InventoryService inventoryService;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> findMine(Long sellerId, String search, Long categoryId, Boolean active,
                                                  Boolean lowStock, int page, int size) {
        Store store = storeService.getOwnedStore(sellerId);
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "name"));
        return PageResponse.from(productRepository.search(store.getId(), categoryId, active, lowStock,
                toSearchPattern(search), pageable), ProductMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ProductResponse findMineById(Long sellerId, Long id) {
        Store store = storeService.getOwnedStore(sellerId);
        return ProductMapper.toResponse(getStoreProduct(store.getId(), id));
    }

    @Transactional(readOnly = true)
    public ProductResponse findMineByBarcode(Long sellerId, String barcode) {
        Store store = storeService.getOwnedStore(sellerId);
        String code = barcode == null ? "" : barcode.trim();
        Product product = productRepository.findFirstByStoreIdAndBarcodeAndDeletedFalse(store.getId(), code)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No se encontró un producto con el código de barras " + code));
        return ProductMapper.toResponse(product);
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> findMyLowStock(Long sellerId) {
        Store store = storeService.getOwnedStore(sellerId);
        return productRepository.findLowStock(store.getId()).stream()
                .map(ProductMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductSyncResponse syncMine(Long sellerId, LocalDateTime since) {
        Store store = storeService.getOwnedStore(sellerId);
        LocalDateTime serverTime = LocalDateTime.now();
        List<ProductResponse> products = productRepository.findChangedSince(store.getId(), since).stream()
                .map(ProductMapper::toResponse)
                .toList();
        return new ProductSyncResponse(serverTime, products);
    }

    @Transactional
    public ProductResponse create(Long sellerId, CreateProductRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        Category category = categoryService.getActiveCategory(request.categoryId());
        String barcode = trimToNull(request.barcode());
        if (barcode != null && productRepository.existsByStoreIdAndBarcodeAndDeletedFalse(store.getId(), barcode)) {
            throw new ConflictException("Ya existe un producto con ese código de barras en tu tienda");
        }
        Product product = Product.builder()
                .store(store)
                .category(category)
                .barcode(barcode)
                .name(request.name().trim())
                .description(trimToNull(request.description()))
                .price(normalizePrice(request.price()))
                .stock(0)
                .minStock(request.minStock())
                .imageUrl(trimToNull(request.imageUrl()))
                .active(true)
                .deleted(false)
                .build();
        product = productRepository.saveAndFlush(product);
        if (request.stock() > 0) {
            Product locked = inventoryService.lockProducts(store.getId(), List.of(product.getId())).getFirst();
            inventoryService.applyMovement(locked, MovementType.ENTRY, request.stock(), INITIAL_STOCK_REASON,
                    InventoryMovement.REFERENCE_MANUAL, null, userRepository.getReferenceById(sellerId));
            product = locked;
        }
        return ProductMapper.toResponse(product);
    }

    @Transactional
    public ProductResponse update(Long sellerId, Long id, UpdateProductRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        Product product = productRepository.findForUpdate(id, store.getId())
                .orElseThrow(() -> productNotFound(id));
        if (!product.getCategory().getId().equals(request.categoryId())) {
            product.setCategory(categoryService.getActiveCategory(request.categoryId()));
        }
        String barcode = trimToNull(request.barcode());
        if (barcode != null && productRepository.existsByStoreIdAndBarcodeAndDeletedFalseAndIdNot(
                store.getId(), barcode, id)) {
            throw new ConflictException("Ya existe un producto con ese código de barras en tu tienda");
        }
        product.setBarcode(barcode);
        product.setName(request.name().trim());
        product.setDescription(trimToNull(request.description()));
        product.setPrice(normalizePrice(request.price()));
        product.setMinStock(request.minStock());
        product.setImageUrl(trimToNull(request.imageUrl()));
        product.setActive(request.active());
        return ProductMapper.toResponse(productRepository.saveAndFlush(product));
    }

    @Transactional
    public void delete(Long sellerId, Long id) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        Product product = productRepository.findForUpdate(id, store.getId())
                .orElseThrow(() -> productNotFound(id));
        product.setDeleted(true);
        product.setActive(false);
        productRepository.saveAndFlush(product);
    }

    @Transactional(readOnly = true)
    public PageResponse<PublicProductResponse> findPublicByStore(Long storeId, String search, Long categoryId,
                                                                 int page, int size) {
        storeService.findPublicById(storeId);
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "name"));
        return PageResponse.from(productRepository.searchPublic(storeId, categoryId, toSearchPattern(search), pageable),
                ProductMapper::toPublicResponse);
    }

    @Transactional(readOnly = true)
    public PublicProductResponse findPublicById(Long id) {
        return productRepository.findPublicById(id)
                .map(ProductMapper::toPublicResponse)
                .orElseThrow(() -> productNotFound(id));
    }

    /**
     * Obtiene un producto no eliminado de la tienda indicada, sin bloquearlo (para lecturas). Para modificar el
     * stock usa {@link InventoryService#lockProducts}.
     *
     * @throws ResourceNotFoundException si no existe, está eliminado o pertenece a otra tienda
     */
    @Transactional(readOnly = true)
    public Product getStoreProduct(Long storeId, Long productId) {
        return productRepository.findByIdAndStoreIdAndDeletedFalse(productId, storeId)
                .orElseThrow(() -> productNotFound(productId));
    }

    private ResourceNotFoundException productNotFound(Long id) {
        return new ResourceNotFoundException("No se encontró el producto con id " + id);
    }

    private BigDecimal normalizePrice(BigDecimal price) {
        return price.setScale(2, RoundingMode.UNNECESSARY);
    }

    private String toSearchPattern(String search) {
        return isBlank(search) ? null : "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
    }

    private String trimToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
