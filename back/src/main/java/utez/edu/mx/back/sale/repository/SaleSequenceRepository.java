package utez.edu.mx.back.sale.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utez.edu.mx.back.sale.model.SaleSequence;

import java.util.Optional;

public interface SaleSequenceRepository extends JpaRepository<SaleSequence, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM SaleSequence s WHERE s.storeId = :storeId")
    Optional<SaleSequence> lockByStoreId(@Param("storeId") Long storeId);
}
