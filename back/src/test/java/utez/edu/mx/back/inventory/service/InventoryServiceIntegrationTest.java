package utez.edu.mx.back.inventory.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import utez.edu.mx.back.category.model.Category;
import utez.edu.mx.back.category.repository.CategoryRepository;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.inventory.controller.dto.MovementRequest;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncRequest;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncResult;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncStatus;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.repository.InventoryMovementRepository;
import utez.edu.mx.back.notification.model.Notification;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.repository.NotificationRepository;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.product.repository.ProductRepository;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.repository.StoreRepository;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@RecordApplicationEvents
class InventoryServiceIntegrationTest {

    @Autowired
    private InventoryService inventoryService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private StoreRepository storeRepository;
    @Autowired
    private CategoryRepository categoryRepository;
    @Autowired
    private ProductRepository productRepository;
    @Autowired
    private InventoryMovementRepository movementRepository;
    @Autowired
    private NotificationRepository notificationRepository;
    @Autowired
    private PlatformTransactionManager transactionManager;
    @Autowired
    private ApplicationEvents events;

    private User seller;
    private Store store;
    private Category category;

    @BeforeEach
    void setUp() {
        seller = createSeller();
        store = storeRepository.save(Store.builder().owner(seller).name("Tienda prueba").address("Calle 1").build());
        category = categoryRepository.save(Category.builder().name("Categoría " + UUID.randomUUID()).build());
    }

    @Test
    void entryIncreasesStockAndRecordsMovement() {
        Product product = createProduct(store, 0, 0);

        MovementSyncResult result = inventoryService.createManualMovement(seller.getId(),
                new MovementRequest(product.getId(), MovementType.ENTRY, 10, null, null));

        assertThat(result.result()).isEqualTo(MovementSyncStatus.APPLIED);
        assertThat(result.movement().quantity()).isEqualTo(10);
        assertThat(result.movement().previousStock()).isZero();
        assertThat(result.movement().newStock()).isEqualTo(10);
        assertThat(result.movement().reason()).isEqualTo("Entrada manual");
        assertThat(stockOf(product)).isEqualTo(10);
    }

    @Test
    void exitWithoutEnoughStockIsRejected() {
        Product product = createProduct(store, 3, 0);

        assertThatThrownBy(() -> inventoryService.createManualMovement(seller.getId(),
                new MovementRequest(product.getId(), MovementType.EXIT, 5, null, null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Stock insuficiente");

        assertThat(stockOf(product)).isEqualTo(3);
        assertThat(movementRepository.search(store.getId(), product.getId(), null, null, null,
                org.springframework.data.domain.Pageable.unpaged()).getTotalElements()).isZero();
    }

    @Test
    void adjustmentSetsAbsoluteStock() {
        Product product = createProduct(store, 12, 0);

        MovementSyncResult result = inventoryService.createManualMovement(seller.getId(),
                new MovementRequest(product.getId(), MovementType.ADJUSTMENT, 7, "Conteo semanal", null));

        assertThat(result.movement().quantity()).isEqualTo(-5);
        assertThat(result.movement().newStock()).isEqualTo(7);
        assertThat(result.movement().reason()).isEqualTo("Conteo semanal");
        assertThat(stockOf(product)).isEqualTo(7);
    }

    @Test
    void sameClientOperationIdIsAppliedOnlyOnce() {
        Product product = createProduct(store, 0, 0);
        String operationId = "op-" + UUID.randomUUID();
        MovementRequest request = new MovementRequest(product.getId(), MovementType.ENTRY, 4, null, operationId);

        MovementSyncResult first = inventoryService.createManualMovement(seller.getId(), request);
        MovementSyncResult second = inventoryService.createManualMovement(seller.getId(), request);

        assertThat(first.result()).isEqualTo(MovementSyncStatus.APPLIED);
        assertThat(second.result()).isEqualTo(MovementSyncStatus.DUPLICATE);
        assertThat(second.movement().id()).isEqualTo(first.movement().id());
        assertThat(stockOf(product)).isEqualTo(4);
    }

    @Test
    void syncAppliesEachOperationIndependently() {
        Product product = createProduct(store, 2, 0);
        String appliedId = "op-" + UUID.randomUUID();
        MovementRequest entry = new MovementRequest(product.getId(), MovementType.ENTRY, 5, null, appliedId);
        MovementRequest tooBigExit = new MovementRequest(product.getId(), MovementType.EXIT, 50, null,
                "op-" + UUID.randomUUID());
        MovementRequest withoutId = new MovementRequest(product.getId(), MovementType.ENTRY, 1, null, null);

        List<MovementSyncResult> results = inventoryService.syncManualMovements(seller.getId(),
                new MovementSyncRequest(Arrays.asList(entry, tooBigExit, entry, withoutId)));

        assertThat(results).extracting(MovementSyncResult::result).containsExactly(
                MovementSyncStatus.APPLIED, MovementSyncStatus.REJECTED,
                MovementSyncStatus.DUPLICATE, MovementSyncStatus.REJECTED);
        assertThat(stockOf(product)).isEqualTo(7);
    }

    @Test
    void publishesLowStockEventOnlyWhenCrossingMinimum() {
        Product product = createProduct(store, 10, 5);

        inventoryService.createManualMovement(seller.getId(),
                new MovementRequest(product.getId(), MovementType.EXIT, 6, null, null));
        inventoryService.createManualMovement(seller.getId(),
                new MovementRequest(product.getId(), MovementType.EXIT, 1, null, null));

        List<LowStockEvent> lowStockEvents = events.stream(LowStockEvent.class).toList();
        assertThat(lowStockEvents).hasSize(1);
        LowStockEvent event = lowStockEvents.getFirst();
        assertThat(event.storeId()).isEqualTo(store.getId());
        assertThat(event.ownerId()).isEqualTo(seller.getId());
        assertThat(event.productId()).isEqualTo(product.getId());
        assertThat(event.stock()).isEqualTo(4);
        assertThat(event.minStock()).isEqualTo(5);

        List<Notification> notifications = notificationRepository
                .findByRecipientId(seller.getId(), org.springframework.data.domain.Pageable.unpaged()).getContent();
        assertThat(notifications).hasSize(1);
        assertThat(notifications.getFirst().getType()).isEqualTo(NotificationType.LOW_STOCK);
        assertThat(notifications.getFirst().getReferenceType()).isEqualTo("PRODUCT");
        assertThat(notifications.getFirst().getReferenceId()).isEqualTo(product.getId());
        assertThat(notifications.getFirst().getMessage()).contains("tiene 4 unidades (mínimo 5)");
    }

    @Test
    void applyMovementRegistersReferenceInsideCallerTransaction() {
        Product product = createProduct(store, 8, 0);
        TransactionTemplate tx = new TransactionTemplate(transactionManager);

        InventoryMovement movement = tx.execute(status -> {
            Product locked = inventoryService.lockProducts(store.getId(), List.of(product.getId(), product.getId()))
                    .getFirst();
            return inventoryService.applyMovement(locked, MovementType.SALE, -3, "Venta", InventoryMovement.REFERENCE_SALE,
                    99L, seller);
        });

        assertThat(movement.getNewStock()).isEqualTo(5);
        assertThat(movement.getReferenceType()).isEqualTo("SALE");
        assertThat(movement.getReferenceId()).isEqualTo(99L);
        assertThat(stockOf(product)).isEqualTo(5);
    }

    @Test
    void lockProductsFailsForProductOfAnotherStore() {
        User otherSeller = createSeller();
        Store otherStore = storeRepository.save(Store.builder().owner(otherSeller).name("Otra").address("Calle 2").build());
        Product foreign = createProduct(otherStore, 5, 0);
        TransactionTemplate tx = new TransactionTemplate(transactionManager);

        assertThatThrownBy(() -> tx.executeWithoutResult(status ->
                inventoryService.lockProducts(store.getId(), List.of(foreign.getId()))))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    private User createSeller() {
        return userRepository.save(User.builder()
                .name("Vendedor")
                .lastName("Prueba")
                .email("seller-" + UUID.randomUUID() + "@test.mx")
                .password("x")
                .role(Role.SELLER)
                .build());
    }

    private Product createProduct(Store owner, int stock, int minStock) {
        return productRepository.save(Product.builder()
                .store(owner)
                .category(category)
                .name("Producto " + UUID.randomUUID())
                .price(new BigDecimal("10.00"))
                .stock(stock)
                .minStock(minStock)
                .build());
    }

    private int stockOf(Product product) {
        return productRepository.findById(product.getId()).orElseThrow().getStock();
    }
}
