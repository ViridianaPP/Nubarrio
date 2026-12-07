package utez.edu.mx.back.sale.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.user.model.User;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "sales",
        uniqueConstraints = @UniqueConstraint(name = "uk_sales_store_sale_number",
                columnNames = {"store_id", "sale_number"}),
        indexes = {
                @Index(name = "idx_sales_store_sold_at", columnList = "store_id, sold_at"),
                @Index(name = "idx_sales_store_conflict", columnList = "store_id, stock_conflict")
        })
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Sale {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "client_sale_id", nullable = false, unique = true, length = 36)
    private String clientSaleId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    /** Folio consecutivo de la venta dentro de la tienda. */
    @Column(name = "sale_number", nullable = false)
    private long saleNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "seller_id", nullable = false)
    private User seller;

    @Builder.Default
    @OneToMany(mappedBy = "sale", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<SaleItem> items = new ArrayList<>();

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 20)
    private SalePaymentMethod paymentMethod = SalePaymentMethod.CASH;

    @Column(name = "amount_received", nullable = false, precision = 12, scale = 2)
    private BigDecimal amountReceived;

    @Column(name = "change_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal change;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SaleStatus status = SaleStatus.COMPLETED;

    @Column(nullable = false)
    private boolean offline;

    /** Fecha en que el dispositivo registró la venta (obligatoria en ventas offline). */
    @Column(name = "client_created_at")
    private LocalDateTime clientCreatedAt;

    /**
     * Momento efectivo de la venta: {@code clientCreatedAt} en ventas offline y la hora del servidor en ventas en
     * línea. Se usa para filtrar y ordenar los reportes.
     */
    @Column(name = "sold_at", nullable = false)
    private LocalDateTime soldAt;

    @Column(name = "stock_conflict", nullable = false)
    private boolean stockConflict;

    @Column(name = "conflict_detail", length = 2000)
    private String conflictDetail;

    @Column(name = "cancel_reason", length = 255)
    private String cancelReason;

    @Column(name = "cancelled_at")
    private LocalDateTime cancelledAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cancelled_by")
    private User cancelledBy;

    /** Fecha de llegada de la venta al servidor. */
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public void addItem(SaleItem item) {
        item.setSale(this);
        items.add(item);
    }
}
