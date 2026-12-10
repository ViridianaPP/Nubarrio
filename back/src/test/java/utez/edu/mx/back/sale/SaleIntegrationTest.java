package utez.edu.mx.back.sale;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import utez.edu.mx.back.category.model.Category;
import utez.edu.mx.back.category.repository.CategoryRepository;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.repository.InventoryMovementRepository;
import utez.edu.mx.back.notification.model.Notification;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.repository.NotificationRepository;
import utez.edu.mx.back.order.model.DeliveryType;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.model.OrderItem;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.model.PaymentMethod;
import utez.edu.mx.back.order.model.PaymentStatus;
import utez.edu.mx.back.order.repository.OrderRepository;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.product.repository.ProductRepository;
import utez.edu.mx.back.sale.controller.dto.CancelSaleRequest;
import utez.edu.mx.back.sale.controller.dto.SaleItemRequest;
import utez.edu.mx.back.sale.controller.dto.SaleRequest;
import utez.edu.mx.back.sale.controller.dto.SaleResponse;
import utez.edu.mx.back.sale.controller.dto.SaleSyncRequest;
import utez.edu.mx.back.sale.controller.dto.SaleSyncResult;
import utez.edu.mx.back.sale.controller.dto.SaleSyncStatus;
import utez.edu.mx.back.sale.controller.dto.SalesSummaryResponse;
import utez.edu.mx.back.sale.model.SaleStatus;
import utez.edu.mx.back.sale.repository.SaleRepository;
import utez.edu.mx.back.sale.service.SaleService;
import utez.edu.mx.back.security.JwtService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.repository.StoreRepository;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SaleIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private SaleService saleService;
    @Autowired
    private SaleRepository saleRepository;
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
    private OrderRepository orderRepository;
    @Autowired
    private JwtService jwtService;

    private User seller;
    private Store store;
    private Category category;
    private String sellerToken;

    @BeforeEach
    void setUp() {
        seller = createUser(Role.SELLER);
        store = storeRepository.save(Store.builder().owner(seller).name("Tienda ventas").address("Calle 1").build());
        category = categoryRepository.save(Category.builder().name("Categoría " + UUID.randomUUID()).build());
        sellerToken = "Bearer " + jwtService.generateToken(UserPrincipal.from(seller));
    }

    @Test
    void onlineSaleUsesServerPriceDeductsStockAndRecordsSaleMovement() {
        Product cola = createProduct(store, "15.50", 10, 0);
        Product chips = createProduct(store, "18.00", 5, 0);

        SaleSyncResult result = saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("100"),
                new SaleItemRequest(cola.getId(), 2, new BigDecimal("1.00")),
                new SaleItemRequest(chips.getId(), 1, null),
                new SaleItemRequest(cola.getId(), 1, null)));

        assertThat(result.result()).isEqualTo(SaleSyncStatus.APPLIED);
        SaleResponse sale = result.sale();
        assertThat(sale.saleNumber()).isEqualTo(1);
        assertThat(sale.items()).hasSize(2);
        assertThat(sale.items().getFirst().quantity()).isEqualTo(3);
        assertThat(sale.items().getFirst().unitPrice()).isEqualByComparingTo("15.50");
        assertThat(sale.total()).isEqualByComparingTo("64.50");
        assertThat(sale.change()).isEqualByComparingTo("35.50");
        assertThat(sale.status()).isEqualTo(SaleStatus.COMPLETED);
        assertThat(sale.stockConflict()).isFalse();
        assertThat(stockOf(cola)).isEqualTo(7);
        assertThat(stockOf(chips)).isEqualTo(4);

        List<InventoryMovement> movements = movements(cola, MovementType.SALE);
        assertThat(movements).hasSize(1);
        assertThat(movements.getFirst().getQuantity()).isEqualTo(-3);
        assertThat(movements.getFirst().getReferenceType()).isEqualTo("SALE");
        assertThat(movements.getFirst().getReferenceId()).isEqualTo(sale.id());

        SaleSyncResult second = saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("20"),
                new SaleItemRequest(chips.getId(), 1, null)));
        assertThat(second.sale().saleNumber()).isEqualTo(2);
    }

    @Test
    void onlineSaleWithInsufficientStockReturnsConflictWithoutChanges() throws Exception {
        Product cola = createProduct(store, "15.50", 10, 0);
        Product chips = createProduct(store, "18.00", 1, 0);

        mockMvc.perform(post("/api/sales").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clientSaleId":"%s","amountReceived":200,
                                 "items":[{"productId":%d,"quantity":2},{"productId":%d,"quantity":3}]}
                                """.formatted(UUID.randomUUID(), cola.getId(), chips.getId())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value(true))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Stock insuficiente")));

        assertThat(stockOf(cola)).isEqualTo(10);
        assertThat(stockOf(chips)).isEqualTo(1);
        assertThat(movements(cola, null)).isEmpty();
        assertThat(saleRepository.findAll()).noneMatch(sale -> sale.getStore().getId().equals(store.getId()));
    }

    @Test
    void sameClientSaleIdIsRegisteredOnlyOnce() throws Exception {
        Product cola = createProduct(store, "10.00", 10, 0);
        String body = """
                {"clientSaleId":"%s","amountReceived":50,"items":[{"productId":%d,"quantity":2}]}
                """.formatted(UUID.randomUUID(), cola.getId());

        mockMvc.perform(post("/api/sales").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.total").value(20.00))
                .andExpect(jsonPath("$.data.change").value(30.00));
        mockMvc.perform(post("/api/sales").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("La venta ya había sido registrada"));

        assertThat(stockOf(cola)).isEqualTo(8);
        assertThat(movements(cola, MovementType.SALE)).hasSize(1);
    }

    @Test
    void offlineSaleWithoutEnoughStockDeductsAvailableMarksConflictAndNotifies() {
        Product cola = createProduct(store, "15.50", 2, 0);
        cola.setActive(false);
        productRepository.save(cola);
        LocalDateTime soldAt = LocalDateTime.now(ZoneOffset.UTC).minusHours(3).withNano(0);

        SaleSyncResult result = saleService.registerSale(seller.getId(), new SaleRequest(
                UUID.randomUUID().toString(), true, soldAt, null, new BigDecimal("100"),
                List.of(new SaleItemRequest(cola.getId(), 5, new BigDecimal("12.50")))));

        assertThat(result.result()).isEqualTo(SaleSyncStatus.APPLIED);
        SaleResponse sale = result.sale();
        assertThat(sale.offline()).isTrue();
        assertThat(sale.total()).isEqualByComparingTo("62.50");
        assertThat(sale.soldAt()).isEqualTo(soldAt);
        assertThat(sale.stockConflict()).isTrue();
        assertThat(sale.conflictDetail()).contains("vendidos 5, disponibles 2").contains("inactivo");
        assertThat(sale.items().getFirst().stockDeducted()).isEqualTo(2);
        assertThat(stockOf(cola)).isZero();

        List<Notification> notifications = notificationRepository
                .findByRecipientId(seller.getId(), Pageable.unpaged()).getContent();
        assertThat(notifications).extracting(Notification::getType).contains(NotificationType.SYNC_CONFLICT);
        Notification conflict = notifications.stream()
                .filter(n -> n.getType() == NotificationType.SYNC_CONFLICT).findFirst().orElseThrow();
        assertThat(conflict.getReferenceType()).isEqualTo("SALE");
        assertThat(conflict.getReferenceId()).isEqualTo(sale.id());

        // Al cancelarla solo se devuelve lo que realmente se descontó.
        saleService.cancelSale(seller.getId(), sale.id(), new CancelSaleRequest("Error de captura"));
        assertThat(stockOf(cola)).isEqualTo(2);
    }

    @Test
    void offlineSaleRequiresDateNotInFutureAndDevicePrice() {
        Product cola = createProduct(store, "15.50", 10, 0);

        assertThatThrownBy(() -> saleService.registerSale(seller.getId(), new SaleRequest(
                UUID.randomUUID().toString(), true, LocalDateTime.now(ZoneOffset.UTC).plusHours(1), null,
                new BigDecimal("100"), List.of(new SaleItemRequest(cola.getId(), 1, new BigDecimal("15.50"))))))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("futuro");
        assertThatThrownBy(() -> saleService.registerSale(seller.getId(), new SaleRequest(
                UUID.randomUUID().toString(), true, null, null,
                new BigDecimal("100"), List.of(new SaleItemRequest(cola.getId(), 1, new BigDecimal("15.50"))))))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("fecha");
        assertThatThrownBy(() -> saleService.registerSale(seller.getId(), new SaleRequest(
                UUID.randomUUID().toString(), true, LocalDateTime.now(ZoneOffset.UTC), null,
                new BigDecimal("100"), List.of(new SaleItemRequest(cola.getId(), 1, null)))))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("precio unitario");
        assertThatThrownBy(() -> saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("10"),
                new SaleItemRequest(cola.getId(), 1, null))))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("monto recibido");
        assertThat(stockOf(cola)).isEqualTo(10);
    }

    @Test
    void syncProcessesEachSaleIndependently() {
        Product cola = createProduct(store, "10.00", 3, 0);
        LocalDateTime soldAt = LocalDateTime.now(ZoneOffset.UTC).minusMinutes(30);
        SaleRequest applied = onlineSale(new BigDecimal("10"), new SaleItemRequest(cola.getId(), 1, null));
        SaleRequest conflicted = new SaleRequest(UUID.randomUUID().toString(), true, soldAt, null,
                new BigDecimal("50"), List.of(new SaleItemRequest(cola.getId(), 4, new BigDecimal("10.00"))));
        SaleRequest rejectedStock = onlineSale(new BigDecimal("10"), new SaleItemRequest(cola.getId(), 1, null));
        SaleRequest invalid = onlineSale(new BigDecimal("10"), new SaleItemRequest(cola.getId(), 0, null));
        SaleRequest foreignProduct = onlineSale(new BigDecimal("10"), new SaleItemRequest(999_999L, 1, null));

        List<SaleSyncResult> results = saleService.syncSales(seller.getId(), new SaleSyncRequest(
                Arrays.asList(applied, conflicted, applied, rejectedStock, invalid, foreignProduct, null)));

        assertThat(results).extracting(SaleSyncResult::result).containsExactly(
                SaleSyncStatus.APPLIED, SaleSyncStatus.APPLIED, SaleSyncStatus.DUPLICATE,
                SaleSyncStatus.REJECTED, SaleSyncStatus.REJECTED, SaleSyncStatus.REJECTED, SaleSyncStatus.REJECTED);
        assertThat(results.get(1).sale().stockConflict()).isTrue();
        assertThat(results.get(2).sale().id()).isEqualTo(results.get(0).sale().id());
        assertThat(results.get(3).message()).contains("Stock insuficiente");
        assertThat(results.get(4).message()).isEqualTo("La cantidad debe ser mayor a 0");
        assertThat(results.get(5).message()).contains("No se encontró el producto");
        assertThat(stockOf(cola)).isZero();
    }

    @Test
    void cancelReturnsStockOnlyOnce() {
        Product cola = createProduct(store, "10.00", 5, 0);
        SaleResponse sale = saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("30"),
                new SaleItemRequest(cola.getId(), 3, null))).sale();
        assertThat(stockOf(cola)).isEqualTo(2);

        SaleResponse cancelled = saleService.cancelSale(seller.getId(), sale.id(),
                new CancelSaleRequest("  Cliente devolvió el producto "));

        assertThat(cancelled.status()).isEqualTo(SaleStatus.CANCELLED);
        assertThat(cancelled.cancelReason()).isEqualTo("Cliente devolvió el producto");
        assertThat(cancelled.cancelledAt()).isNotNull();
        assertThat(stockOf(cola)).isEqualTo(5);
        List<InventoryMovement> restock = movements(cola, MovementType.SALE_CANCELLED);
        assertThat(restock).hasSize(1);
        assertThat(restock.getFirst().getQuantity()).isEqualTo(3);
        assertThat(restock.getFirst().getReferenceId()).isEqualTo(sale.id());

        assertThatThrownBy(() -> saleService.cancelSale(seller.getId(), sale.id(), new CancelSaleRequest("Otra vez")))
                .isInstanceOf(ConflictException.class);
        assertThat(stockOf(cola)).isEqualTo(5);

        SalesSummaryResponse summary = saleService.summarize(seller.getId(), null, null);
        assertThat(summary.salesCount()).isZero();
        assertThat(summary.totalSold()).isEqualByComparingTo("0");
    }

    @Test
    void summaryCountsCompletedSalesAndTopProducts() {
        Product cola = createProduct(store, "10.00", 50, 0);
        Product chips = createProduct(store, "20.00", 50, 0);
        saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("100"),
                new SaleItemRequest(cola.getId(), 5, null), new SaleItemRequest(chips.getId(), 1, null)));
        saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("100"),
                new SaleItemRequest(chips.getId(), 2, null)));

        SalesSummaryResponse summary = saleService.summarize(seller.getId(), null, null);

        assertThat(summary.salesCount()).isEqualTo(2);
        assertThat(summary.totalSold()).isEqualByComparingTo("110.00");
        assertThat(summary.averageTicket()).isEqualByComparingTo("55.00");
        assertThat(summary.topProducts()).hasSize(2);
        assertThat(summary.topProducts().getFirst().productId()).isEqualTo(cola.getId());
        assertThat(summary.topProducts().getFirst().quantity()).isEqualTo(5);
        assertThat(summary.topProducts().get(1).total()).isEqualByComparingTo("60.00");
    }

    @Test
    void summaryEndpointFiltersByUtcRangeLikeTheFront() throws Exception {
        Product cola = createProduct(store, "10.00", 5, 0);
        saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("10"),
                new SaleItemRequest(cola.getId(), 1, null)));
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC).withNano(0);

        mockMvc.perform(get("/api/sales/summary").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .param("from", now.minusHours(12).toString())
                        .param("to", now.plusHours(12).toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.salesCount").value(1));
    }

    @Test
    void summaryAddsDeliveredOnlineOrdersButNotPendingOnes() {
        Product cola = createProduct(store, "10.00", 50, 0);
        Product chips = createProduct(store, "20.00", 50, 0);
        saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("100"),
                new SaleItemRequest(cola.getId(), 1, null)));
        User customer = createUser(Role.CUSTOMER);
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        saveOrder(customer, chips, 3, OrderStatus.DELIVERED, now);
        saveOrder(customer, chips, 1, OrderStatus.PREPARING, null);

        SalesSummaryResponse summary = saleService.summarize(seller.getId(), now.minusHours(1), now.plusHours(1));

        assertThat(summary.salesCount()).isEqualTo(2);
        assertThat(summary.posSalesCount()).isEqualTo(1);
        assertThat(summary.deliveredOrdersCount()).isEqualTo(1);
        // 10 del punto de venta + 60 del pedido + 15 de envío.
        assertThat(summary.totalSold()).isEqualByComparingTo("85.00");
        assertThat(summary.averageTicket()).isEqualByComparingTo("42.50");
        assertThat(summary.topProducts().getFirst().productId()).isEqualTo(chips.getId());
        assertThat(summary.topProducts().getFirst().quantity()).isEqualTo(3);

        SalesSummaryResponse yesterday = saleService.summarize(seller.getId(), now.minusDays(2), now.minusDays(1));
        assertThat(yesterday.salesCount()).isZero();
    }

    private void saveOrder(User customer, Product product, int quantity, OrderStatus status, LocalDateTime deliveredAt) {
        BigDecimal subtotal = product.getPrice().multiply(BigDecimal.valueOf(quantity));
        Order order = Order.builder()
                .clientOrderId(UUID.randomUUID().toString())
                .store(store)
                .customer(customer)
                .subtotal(subtotal)
                .deliveryFee(new BigDecimal("15.00"))
                .total(subtotal.add(new BigDecimal("15.00")))
                .paymentMethod(PaymentMethod.CASH)
                .paymentStatus(status == OrderStatus.DELIVERED ? PaymentStatus.PAID : PaymentStatus.PENDING)
                .deliveryType(DeliveryType.PICKUP)
                .contactPhone("7771234567")
                .status(status)
                .deliveredAt(deliveredAt)
                .build();
        order.addItem(OrderItem.builder().product(product).productName(product.getName())
                .unitPrice(product.getPrice()).quantity(quantity).subtotal(subtotal).build());
        orderRepository.save(order);
    }

    @Test
    void salesAreIsolatedByStoreAndForbiddenForCustomers() throws Exception {
        Product cola = createProduct(store, "10.00", 5, 0);
        SaleResponse sale = saleService.registerSale(seller.getId(), onlineSale(new BigDecimal("10"),
                new SaleItemRequest(cola.getId(), 1, null))).sale();
        User otherSeller = createUser(Role.SELLER);
        storeRepository.save(Store.builder().owner(otherSeller).name("Otra").address("Calle 2").build());
        String otherToken = "Bearer " + jwtService.generateToken(UserPrincipal.from(otherSeller));
        String customerToken = "Bearer " + jwtService.generateToken(UserPrincipal.from(createUser(Role.CUSTOMER)));

        mockMvc.perform(get("/api/sales/{id}", sale.id()).header(HttpHeaders.AUTHORIZATION, sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].productId").value(cola.getId()));
        mockMvc.perform(get("/api/sales/{id}", sale.id()).header(HttpHeaders.AUTHORIZATION, otherToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/sales").header(HttpHeaders.AUTHORIZATION, otherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mockMvc.perform(post("/api/sales/{id}/cancel", sale.id()).header(HttpHeaders.AUTHORIZATION, otherToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"x\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/sales/{id}/cancel", sale.id()).header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\" \"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/sales").header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/sales").header(HttpHeaders.AUTHORIZATION, customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clientSaleId":"%s","amountReceived":10,"items":[{"productId":%d,"quantity":1}]}
                                """.formatted(UUID.randomUUID(), cola.getId())))
                .andExpect(status().isForbidden());
        assertThat(stockOf(cola)).isEqualTo(4);
    }

    private SaleRequest onlineSale(BigDecimal amountReceived, SaleItemRequest... items) {
        return new SaleRequest(UUID.randomUUID().toString(), false, null, null, amountReceived, List.of(items));
    }

    private User createUser(Role role) {
        return userRepository.save(User.builder()
                .name("Usuario")
                .lastName("Prueba")
                .email(role.name().toLowerCase() + "-" + UUID.randomUUID() + "@test.mx")
                .password("x")
                .role(role)
                .build());
    }

    private Product createProduct(Store owner, String price, int stock, int minStock) {
        return productRepository.save(Product.builder()
                .store(owner)
                .category(category)
                .name("Producto " + UUID.randomUUID())
                .price(new BigDecimal(price))
                .stock(stock)
                .minStock(minStock)
                .build());
    }

    private int stockOf(Product product) {
        return productRepository.findById(product.getId()).orElseThrow().getStock();
    }

    private List<InventoryMovement> movements(Product product, MovementType type) {
        return movementRepository.search(store.getId(), product.getId(), type, null, null, Pageable.unpaged())
                .getContent();
    }
}
