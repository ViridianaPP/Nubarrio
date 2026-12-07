package utez.edu.mx.back.sale.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Último folio de venta asignado por tienda. Se bloquea con SELECT ... FOR UPDATE al registrar una venta para que el
 * folio consecutivo sea seguro ante ventas concurrentes.
 */
@Entity
@Table(name = "sale_sequences")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SaleSequence {

    @Id
    @Column(name = "store_id")
    private Long storeId;

    @Column(name = "last_number", nullable = false)
    private long lastNumber;
}
