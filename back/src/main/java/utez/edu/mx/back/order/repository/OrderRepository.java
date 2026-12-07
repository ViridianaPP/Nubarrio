package utez.edu.mx.back.order.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderStatus;

import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {

    Optional<Order> findByClientOrderId(String clientOrderId);

    boolean existsByBackupCode(String backupCode);

    @EntityGraph(attributePaths = {"store", "customer"})
    Optional<Order> findByIdAndCustomerId(Long id, Long customerId);

    @EntityGraph(attributePaths = {"store", "customer"})
    Optional<Order> findByIdAndStoreId(Long id, Long storeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id AND o.customer.id = :customerId")
    Optional<Order> lockByIdAndCustomerId(@Param("id") Long id, @Param("customerId") Long customerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id AND o.store.id = :storeId")
    Optional<Order> lockByIdAndStoreId(@Param("id") Long id, @Param("storeId") Long storeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.qrToken = :qrToken AND o.store.id = :storeId")
    Optional<Order> lockByQrTokenAndStoreId(@Param("qrToken") String qrToken, @Param("storeId") Long storeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.backupCode = :backupCode AND o.store.id = :storeId")
    Optional<Order> lockByBackupCodeAndStoreId(@Param("backupCode") String backupCode, @Param("storeId") Long storeId);

    @EntityGraph(attributePaths = {"store", "customer"})
    @Query("SELECT o FROM Order o WHERE o.qrToken = :qrToken AND o.store.id = :storeId")
    Optional<Order> findByQrTokenAndStoreId(@Param("qrToken") String qrToken, @Param("storeId") Long storeId);

    @EntityGraph(attributePaths = {"store", "customer"})
    @Query("SELECT o FROM Order o WHERE o.backupCode = :backupCode AND o.store.id = :storeId")
    Optional<Order> findByBackupCodeAndStoreId(@Param("backupCode") String backupCode, @Param("storeId") Long storeId);

    @EntityGraph(attributePaths = {"store", "customer"})
    @Query("""
            SELECT o FROM Order o
            WHERE o.customer.id = :customerId
              AND (:status IS NULL OR o.status = :status)
            """)
    Page<Order> searchByCustomer(@Param("customerId") Long customerId,
                                 @Param("status") OrderStatus status,
                                 Pageable pageable);

    @EntityGraph(attributePaths = {"store", "customer"})
    @Query("""
            SELECT o FROM Order o
            WHERE (:storeId IS NULL OR o.store.id = :storeId)
              AND (:status IS NULL OR o.status = :status)
            """)
    Page<Order> search(@Param("storeId") Long storeId,
                       @Param("status") OrderStatus status,
                       Pageable pageable);
}
