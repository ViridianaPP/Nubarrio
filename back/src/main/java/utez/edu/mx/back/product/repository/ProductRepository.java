package utez.edu.mx.back.product.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utez.edu.mx.back.product.model.Product;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    boolean existsByCategoryId(Long categoryId);

    boolean existsByStoreIdAndBarcodeAndDeletedFalse(Long storeId, String barcode);

    boolean existsByStoreIdAndBarcodeAndDeletedFalseAndIdNot(Long storeId, String barcode, Long id);

    @EntityGraph(attributePaths = "category")
    Optional<Product> findByIdAndStoreIdAndDeletedFalse(Long id, Long storeId);

    @EntityGraph(attributePaths = "category")
    Optional<Product> findFirstByStoreIdAndBarcodeAndDeletedFalse(Long storeId, String barcode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Product p WHERE p.id = :id AND p.store.id = :storeId AND p.deleted = false")
    Optional<Product> findForUpdate(@Param("id") Long id, @Param("storeId") Long storeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Product p WHERE p.store.id = :storeId AND p.id IN :ids ORDER BY p.id ASC")
    List<Product> lockAllByStoreIdAndIdIn(@Param("storeId") Long storeId, @Param("ids") Collection<Long> ids);

    @EntityGraph(attributePaths = "category")
    @Query("""
            SELECT p FROM Product p
            WHERE p.store.id = :storeId
              AND p.deleted = false
              AND (:categoryId IS NULL OR p.category.id = :categoryId)
              AND (:active IS NULL OR p.active = :active)
              AND (:lowStock IS NULL
                   OR (:lowStock = true AND p.stock <= p.minStock)
                   OR (:lowStock = false AND p.stock > p.minStock))
              AND (:search IS NULL
                   OR LOWER(p.name) LIKE :search
                   OR LOWER(p.description) LIKE :search
                   OR LOWER(p.barcode) LIKE :search)
            """)
    Page<Product> search(@Param("storeId") Long storeId,
                         @Param("categoryId") Long categoryId,
                         @Param("active") Boolean active,
                         @Param("lowStock") Boolean lowStock,
                         @Param("search") String search,
                         Pageable pageable);

    @EntityGraph(attributePaths = "category")
    @Query("""
            SELECT p FROM Product p
            WHERE p.store.id = :storeId
              AND p.deleted = false
              AND p.active = true
              AND p.stock <= p.minStock
            ORDER BY p.stock ASC, p.name ASC
            """)
    List<Product> findLowStock(@Param("storeId") Long storeId);

    @EntityGraph(attributePaths = "category")
    @Query("""
            SELECT p FROM Product p
            WHERE p.store.id = :storeId
              AND ((:since IS NULL AND p.deleted = false) OR p.updatedAt >= :since)
            ORDER BY p.updatedAt ASC, p.id ASC
            """)
    List<Product> findChangedSince(@Param("storeId") Long storeId, @Param("since") LocalDateTime since);

    @EntityGraph(attributePaths = "category")
    @Query("""
            SELECT p FROM Product p
            WHERE p.store.id = :storeId
              AND p.store.status = utez.edu.mx.back.store.model.StoreStatus.ACTIVE
              AND p.active = true
              AND p.deleted = false
              AND (:categoryId IS NULL OR p.category.id = :categoryId)
              AND (:search IS NULL
                   OR LOWER(p.name) LIKE :search
                   OR LOWER(p.description) LIKE :search)
            """)
    Page<Product> searchPublic(@Param("storeId") Long storeId,
                               @Param("categoryId") Long categoryId,
                               @Param("search") String search,
                               Pageable pageable);

    @EntityGraph(attributePaths = {"category", "store"})
    @Query("""
            SELECT p FROM Product p
            WHERE p.id = :id
              AND p.store.status = utez.edu.mx.back.store.model.StoreStatus.ACTIVE
              AND p.active = true
              AND p.deleted = false
            """)
    Optional<Product> findPublicById(@Param("id") Long id);
}
