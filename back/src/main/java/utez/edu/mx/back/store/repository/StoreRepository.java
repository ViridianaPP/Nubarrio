package utez.edu.mx.back.store.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.model.StoreStatus;

import java.util.Optional;

public interface StoreRepository extends JpaRepository<Store, Long> {

    Optional<Store> findByOwnerId(Long ownerId);

    boolean existsByOwnerId(Long ownerId);

    Optional<Store> findByIdAndStatus(Long id, StoreStatus status);

    @EntityGraph(attributePaths = "owner")
    @Query("SELECT s FROM Store s WHERE s.id = :id")
    Optional<Store> findWithOwnerById(@Param("id") Long id);

    @EntityGraph(attributePaths = "owner")
    @Query("""
            SELECT s FROM Store s
            WHERE (:status IS NULL OR s.status = :status)
              AND (:search IS NULL
                   OR LOWER(s.name) LIKE :search
                   OR LOWER(s.address) LIKE :search
                   OR LOWER(CONCAT(s.owner.name, ' ', s.owner.lastName)) LIKE :search
                   OR LOWER(s.owner.email) LIKE :search)
            """)
    Page<Store> search(@Param("status") StoreStatus status,
                       @Param("search") String search,
                       Pageable pageable);

    @Query("""
            SELECT s FROM Store s
            WHERE s.status = utez.edu.mx.back.store.model.StoreStatus.ACTIVE
              AND (:search IS NULL
                   OR LOWER(s.name) LIKE :search
                   OR LOWER(s.description) LIKE :search
                   OR LOWER(s.address) LIKE :search)
            """)
    Page<Store> searchActive(@Param("search") String search, Pageable pageable);
}
