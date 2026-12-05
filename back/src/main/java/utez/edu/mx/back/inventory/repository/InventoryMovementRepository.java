package utez.edu.mx.back.inventory.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;

import java.time.LocalDateTime;
import java.util.Optional;

public interface InventoryMovementRepository extends JpaRepository<InventoryMovement, Long> {

    @EntityGraph(attributePaths = {"product", "createdBy"})
    Optional<InventoryMovement> findByClientOperationId(String clientOperationId);

    @EntityGraph(attributePaths = {"product", "createdBy"})
    @Query("""
            SELECT m FROM InventoryMovement m
            WHERE m.store.id = :storeId
              AND (:productId IS NULL OR m.product.id = :productId)
              AND (:type IS NULL OR m.type = :type)
              AND (:from IS NULL OR m.createdAt >= :from)
              AND (:to IS NULL OR m.createdAt <= :to)
            """)
    Page<InventoryMovement> search(@Param("storeId") Long storeId,
                                   @Param("productId") Long productId,
                                   @Param("type") MovementType type,
                                   @Param("from") LocalDateTime from,
                                   @Param("to") LocalDateTime to,
                                   Pageable pageable);
}
