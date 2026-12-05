package utez.edu.mx.back.sale.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utez.edu.mx.back.sale.model.Sale;
import utez.edu.mx.back.sale.model.SaleStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface SaleRepository extends JpaRepository<Sale, Long> {

    @EntityGraph(attributePaths = {"items", "seller", "cancelledBy"})
    Optional<Sale> findByClientSaleId(String clientSaleId);

    @EntityGraph(attributePaths = {"items", "seller", "cancelledBy"})
    Optional<Sale> findByIdAndStoreId(Long id, Long storeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Sale s WHERE s.id = :id AND s.store.id = :storeId")
    Optional<Sale> lockByIdAndStoreId(@Param("id") Long id, @Param("storeId") Long storeId);

    @EntityGraph(attributePaths = {"seller", "cancelledBy"})
    @Query("""
            SELECT s FROM Sale s
            WHERE s.store.id = :storeId
              AND (:status IS NULL OR s.status = :status)
              AND (:from IS NULL OR s.soldAt >= :from)
              AND (:to IS NULL OR s.soldAt <= :to)
            """)
    Page<Sale> search(@Param("storeId") Long storeId,
                      @Param("status") SaleStatus status,
                      @Param("from") LocalDateTime from,
                      @Param("to") LocalDateTime to,
                      Pageable pageable);

    @EntityGraph(attributePaths = {"seller", "cancelledBy"})
    Page<Sale> findByStoreIdAndStockConflictTrue(Long storeId, Pageable pageable);

    @Query("""
            SELECT new utez.edu.mx.back.sale.repository.SaleTotals(COUNT(s), SUM(s.total))
            FROM Sale s
            WHERE s.store.id = :storeId
              AND s.status = utez.edu.mx.back.sale.model.SaleStatus.COMPLETED
              AND (:from IS NULL OR s.soldAt >= :from)
              AND (:to IS NULL OR s.soldAt <= :to)
            """)
    SaleTotals summarize(@Param("storeId") Long storeId,
                         @Param("from") LocalDateTime from,
                         @Param("to") LocalDateTime to);

    @Query("""
            SELECT new utez.edu.mx.back.sale.repository.TopProductRow(
                p.id, p.name, SUM(i.quantity), SUM(i.subtotal))
            FROM SaleItem i
            JOIN i.sale s
            JOIN i.product p
            WHERE s.store.id = :storeId
              AND s.status = utez.edu.mx.back.sale.model.SaleStatus.COMPLETED
              AND (:from IS NULL OR s.soldAt >= :from)
              AND (:to IS NULL OR s.soldAt <= :to)
            GROUP BY p.id, p.name
            ORDER BY SUM(i.quantity) DESC, p.id ASC
            """)
    List<TopProductRow> findTopProducts(@Param("storeId") Long storeId,
                                        @Param("from") LocalDateTime from,
                                        @Param("to") LocalDateTime to,
                                        Pageable pageable);
}
