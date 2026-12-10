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
import utez.edu.mx.back.sale.repository.SaleTotals;
import utez.edu.mx.back.sale.repository.TopProductRow;

import java.time.LocalDateTime;
import java.util.List;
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

    /** Pedidos entregados de la tienda en el rango (por fecha de entrega): cuentan como ventas en línea. */
    @Query("""
            SELECT new utez.edu.mx.back.sale.repository.SaleTotals(COUNT(o), SUM(o.total))
            FROM Order o
            WHERE o.store.id = :storeId
              AND o.status = utez.edu.mx.back.order.model.OrderStatus.DELIVERED
              AND (:from IS NULL OR o.deliveredAt >= :from)
              AND (:to IS NULL OR o.deliveredAt <= :to)
            """)
    SaleTotals summarizeDelivered(@Param("storeId") Long storeId,
                                  @Param("from") LocalDateTime from,
                                  @Param("to") LocalDateTime to);

    /** Productos de los pedidos entregados en el rango, agrupados (cantidad e importe). */
    @Query("""
            SELECT new utez.edu.mx.back.sale.repository.TopProductRow(
                i.product.id, i.productName, SUM(i.quantity), SUM(i.subtotal))
            FROM OrderItem i
            JOIN i.order o
            WHERE o.store.id = :storeId
              AND o.status = utez.edu.mx.back.order.model.OrderStatus.DELIVERED
              AND (:from IS NULL OR o.deliveredAt >= :from)
              AND (:to IS NULL OR o.deliveredAt <= :to)
            GROUP BY i.product.id, i.productName
            """)
    List<TopProductRow> findDeliveredProducts(@Param("storeId") Long storeId,
                                              @Param("from") LocalDateTime from,
                                              @Param("to") LocalDateTime to);
}
