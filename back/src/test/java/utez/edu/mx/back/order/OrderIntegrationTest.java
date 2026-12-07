package utez.edu.mx.back.order;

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
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.repository.InventoryMovementRepository;
import utez.edu.mx.back.notification.model.Notification;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.repository.NotificationRepository;
import utez.edu.mx.back.order.controller.dto.CreateOrderRequest;
import utez.edu.mx.back.order.controller.dto.DeliveryCodeRequest;
import utez.edu.mx.back.order.controller.dto.OrderItemRequest;
import utez.edu.mx.back.order.controller.dto.OrderPaymentResult;
import utez.edu.mx.back.order.controller.dto.OrderQrResponse;
import utez.edu.mx.back.order.controller.dto.OrderResponse;
import utez.edu.mx.back.order.controller.dto.OrderSyncRequest;
import utez.edu.mx.back.order.controller.dto.OrderSyncResult;
import utez.edu.mx.back.order.controller.dto.OrderSyncStatus;
import utez.edu.mx.back.order.controller.dto.PaymentRequest;
import utez.edu.mx.back.order.controller.dto.UpdateOrderStatusRequest;
import utez.edu.mx.back.order.model.DeliveryType;
import utez.edu.mx.back.order.model.OrderStatus;
import utez.edu.mx.back.order.model.PaymentMethod;
import utez.edu.mx.back.order.model.PaymentStatus;
import utez.edu.mx.back.order.service.OrderCreationService;
import utez.edu.mx.back.order.service.OrderPaymentService;
import utez.edu.mx.back.order.service.OrderService;
import utez.edu.mx.back.order.service.StoreOrderService;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.product.repository.ProductRepository;
import utez.edu.mx.back.security.JwtService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.repository.StoreRepository;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;

import java.math.BigDecimal;
import java.time.Year;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OrderIntegrationTest {

    private static final String APPROVED_CARD = "4242 4242 4242 4242";
    private static final String DECLINED_CARD = "4000000000000002";

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private JwtService jwtService;
    @Autowired
    private OrderCreationService creationService;
    @Autowired
    private OrderService orderService;
    @Autowired
    private OrderPaymentService paymentService;
    @Autowired
    private StoreOrderService storeOrderService;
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

    private User seller;
    private User customer;
    private Store store;
    private Category category;

    @BeforeEach
    void setUp() {
        seller = createUser(Role.SELLER);
        customer = createUser(Role.CUSTOMER);
        store = storeRepository.save(Store.builder()
                .owner(seller)
                .name("Abarrotes Doña Mary")
                .address("Calle 1")
                .pickupEnabled(true)
                .deliveryEnabled(true)
                .deliveryFee(new BigDecimal("25.00"))
                .build());
        category = categoryRepository.save(Category.builder().name("Categoría " + UUID.randomUUID()).build());
    }

    @Test
    void cashOrderIsConfirmedAndReservesStock() {
        Product soda = createProduct(10, "18.50");
        Product chips = createProduct(5, "15.00");

        OrderSyncResult result = creationService.create(customer.getId(), pickup(PaymentMethod.CASH,
                item(soda, 2), item(chips, 1), item(soda, 1)));

        OrderResponse order = result.order();
        assertThat(result.result()).isEqualTo(OrderSyncStatus.CONFIRMED);
        assertThat(order.status()).isEqualTo(OrderStatus.CONFIRMED);
        assertThat(order.paymentStatus()).isEqualTo(PaymentStatus.PENDING);
        assertThat(order.items()).hasSize(2);
        assertThat(order.subtotal()).isEqualByComparingTo("70.50");
        assertThat(order.deliveryFee()).isEqualByComparingTo("0.00");
        assertThat(order.total()).isEqualByComparingTo("70.50");
        assertThat(order.qrAvailable()).isTrue();
        assertThat(order.stockIssues()).isEmpty();
        assertThat(order.history()).extracting(h -> h.toStatus()).containsExactly(OrderStatus.CONFIRMED);
        assertThat(stockOf(soda)).isEqualTo(7);
        assertThat(stockOf(chips)).isEqualTo(4);
        assertThat(movementRepository.findAll()).filteredOn(m -> m.getReferenceId() != null
                        && m.getReferenceId().equals(order.id()) && "ORDER".equals(m.getReferenceType()))
                .extracting(m -> m.getType()).containsOnly(MovementType.ORDER_RESERVE).hasSize(2);
        assertThat(notificationTypes(seller)).contains(NotificationType.NEW_ORDER);
        assertThat(notificationTypes(customer)).contains(NotificationType.ORDER_CONFIRMED);

        OrderQrResponse qr = orderService.getMyQr(customer.getId(), order.id());
        assertThat(qr.qrToken()).hasSize(43).matches("^[A-Za-z0-9_-]+$");
        assertThat(qr.backupCode()).matches("^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$");
    }

    @Test
    void missingStockRejectsOrderWithDetailAndReservesNothing() {
        Product soda = createProduct(3, "18.50");
        Product chips = createProduct(10, "15.00");
        Product inactive = createProduct(10, "9.00");
        inactive.setActive(false);
        productRepository.save(inactive);

        OrderSyncResult result = creationService.create(customer.getId(), pickup(PaymentMethod.CASH,
                item(soda, 5), item(chips, 2), item(inactive, 1)));

        assertThat(result.result()).isEqualTo(OrderSyncStatus.REJECTED);
        OrderResponse order = result.order();
        assertThat(order.status()).isEqualTo(OrderStatus.REJECTED);
        assertThat(order.statusReason()).contains("existencias suficientes");
        assertThat(order.qrAvailable()).isFalse();
        assertThat(order.stockIssues()).hasSize(2);
        assertThat(order.stockIssues().get(0).productId()).isEqualTo(soda.getId());
        assertThat(order.stockIssues().get(0).requested()).isEqualTo(5);
        assertThat(order.stockIssues().get(0).available()).isEqualTo(3);
        assertThat(order.stockIssues().get(1).productId()).isEqualTo(inactive.getId());
        assertThat(order.stockIssues().get(1).available()).isZero();
        assertThat(stockOf(soda)).isEqualTo(3);
        assertThat(stockOf(chips)).isEqualTo(10);
        assertThat(notificationTypes(customer)).contains(NotificationType.ORDER_REJECTED);
        assertThatThrownBy(() -> orderService.getMyQr(customer.getId(), order.id()))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void repeatingClientOrderIdReturnsExistingOrder() {
        Product soda = createProduct(10, "10.00");
        CreateOrderRequest request = pickup(PaymentMethod.CASH, item(soda, 4));

        OrderSyncResult first = creationService.create(customer.getId(), request);
        OrderSyncResult second = creationService.create(customer.getId(), request);
        List<OrderSyncResult> batch = creationService.sync(customer.getId(), new OrderSyncRequest(Arrays.asList(
                request,
                pickup(PaymentMethod.CASH, item(soda, 1)),
                pickup(PaymentMethod.CASH, new OrderItemRequest(soda.getId(), 0)),
                null)));

        assertThat(second.result()).isEqualTo(OrderSyncStatus.DUPLICATE);
        assertThat(second.order().id()).isEqualTo(first.order().id());
        assertThat(batch).extracting(OrderSyncResult::result).containsExactly(OrderSyncStatus.DUPLICATE,
                OrderSyncStatus.CONFIRMED, OrderSyncStatus.INVALID, OrderSyncStatus.INVALID);
        assertThat(stockOf(soda)).isEqualTo(5);

        User otherCustomer = createUser(Role.CUSTOMER);
        assertThatThrownBy(() -> creationService.create(otherCustomer.getId(), request))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void onlinePaymentDeclinedThenApproved() {
        Product soda = createProduct(10, "20.00");
        OrderResponse order = creationService.create(customer.getId(), delivery(PaymentMethod.ONLINE, item(soda, 2)))
                .order();
        assertThat(order.status()).isEqualTo(OrderStatus.PENDING_CONFIRMATION);
        assertThat(order.total()).isEqualByComparingTo("65.00");
        assertThat(stockOf(soda)).isEqualTo(8);
        assertThatThrownBy(() -> orderService.getMyQr(customer.getId(), order.id()))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> paymentService.pay(customer.getId(), order.id(), card("4242424242424241")))
                .isInstanceOf(BadRequestException.class);

        OrderPaymentResult declined = paymentService.pay(customer.getId(), order.id(), card(DECLINED_CARD));
        assertThat(declined.approved()).isFalse();
        assertThat(declined.order().paymentStatus()).isEqualTo(PaymentStatus.FAILED);
        assertThat(declined.order().status()).isEqualTo(OrderStatus.PENDING_CONFIRMATION);
        assertThat(declined.order().cardLast4()).isEqualTo("0002");
        assertThat(notificationTypes(customer)).contains(NotificationType.PAYMENT_FAILED);

        OrderPaymentResult approved = paymentService.pay(customer.getId(), order.id(), card(APPROVED_CARD));
        assertThat(approved.approved()).isTrue();
        assertThat(approved.order().paymentStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(approved.order().status()).isEqualTo(OrderStatus.CONFIRMED);
        assertThat(approved.order().paymentReference()).startsWith("SIM-");
        assertThat(approved.order().cardLast4()).isEqualTo("4242");
        assertThat(approved.order().qrAvailable()).isTrue();
        assertThat(notificationTypes(customer)).contains(NotificationType.PAYMENT_APPROVED);
        assertThat(notificationTypes(seller)).contains(NotificationType.ORDER_CONFIRMED);
        assertThatThrownBy(() -> paymentService.pay(customer.getId(), order.id(), card(APPROVED_CARD)))
                .isInstanceOf(ConflictException.class).hasMessage("El pedido ya fue pagado");

        OrderResponse rejected = storeOrderService.updateStatus(seller.getId(), order.id(),
                new UpdateOrderStatusRequest(OrderStatus.REJECTED, "Nos quedamos sin repartidor"));
        assertThat(rejected.paymentStatus()).isEqualTo(PaymentStatus.REFUNDED);
        assertThat(rejected.statusReason()).isEqualTo("Nos quedamos sin repartidor");
        assertThat(stockOf(soda)).isEqualTo(10);
    }

    @Test
    void pickupFlowIsDeliveredByQrOnlyOnce() {
        Product soda = createProduct(10, "10.00");
        Long orderId = creationService.create(customer.getId(), pickup(PaymentMethod.CASH, item(soda, 1))).order().id();
        String qrToken = orderService.getMyQr(customer.getId(), orderId).qrToken();
        DeliveryCodeRequest code = new DeliveryCodeRequest(qrToken, null);

        assertThatThrownBy(() -> storeOrderService.previewDelivery(seller.getId(), code))
                .isInstanceOf(ConflictException.class).hasMessageContaining("no está listo para entregarse");
        advance(orderId, OrderStatus.PREPARING);
        advance(orderId, OrderStatus.READY_FOR_PICKUP);
        assertThat(notificationTypes(customer)).contains(NotificationType.ORDER_PREPARING, NotificationType.ORDER_READY);

        OrderResponse preview = storeOrderService.previewDelivery(seller.getId(), code);
        assertThat(preview.status()).isEqualTo(OrderStatus.READY_FOR_PICKUP);
        OrderResponse delivered = storeOrderService.confirmDelivery(seller.getId(), code);
        assertThat(delivered.status()).isEqualTo(OrderStatus.DELIVERED);
        assertThat(delivered.paymentStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(delivered.qrUsedAt()).isNotNull();
        assertThat(delivered.deliveredAt()).isNotNull();
        assertThat(delivered.deliveredByName()).isEqualTo("Prueba Pedidos");
        assertThat(delivered.qrAvailable()).isFalse();
        assertThat(delivered.history()).extracting(h -> h.toStatus()).containsExactly(OrderStatus.CONFIRMED,
                OrderStatus.PREPARING, OrderStatus.READY_FOR_PICKUP, OrderStatus.DELIVERED);
        assertThat(notificationTypes(customer)).contains(NotificationType.ORDER_DELIVERED);
        assertThat(stockOf(soda)).isEqualTo(9);

        assertThatThrownBy(() -> storeOrderService.confirmDelivery(seller.getId(), code))
                .isInstanceOf(ConflictException.class).hasMessage("Este código ya fue utilizado");
        assertThatThrownBy(() -> storeOrderService.confirmDelivery(seller.getId(),
                new DeliveryCodeRequest(qrToken.toUpperCase(), null)))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void deliveryOrderIsDeliveredByBackupCode() {
        Product soda = createProduct(10, "10.00");
        OrderResponse order = creationService.create(customer.getId(), delivery(PaymentMethod.CASH, item(soda, 3)))
                .order();
        assertThat(order.total()).isEqualByComparingTo("55.00");
        assertThat(order.deliveryLatitude()).isEqualTo(18.85);
        String backupCode = orderService.getMyQr(customer.getId(), order.id()).backupCode();

        advance(order.id(), OrderStatus.PREPARING);
        assertThatThrownBy(() -> advance(order.id(), OrderStatus.READY_FOR_PICKUP))
                .isInstanceOf(ConflictException.class).hasMessageContaining("a domicilio");
        advance(order.id(), OrderStatus.OUT_FOR_DELIVERY);

        String typed = backupCode.substring(0, 4).toLowerCase() + "-" + backupCode.substring(4);
        OrderResponse delivered = storeOrderService.confirmDelivery(seller.getId(), new DeliveryCodeRequest(null, typed));
        assertThat(delivered.status()).isEqualTo(OrderStatus.DELIVERED);
        assertThat(delivered.paymentStatus()).isEqualTo(PaymentStatus.PAID);
        assertThatThrownBy(() -> storeOrderService.confirmDelivery(seller.getId(),
                new DeliveryCodeRequest(null, backupCode)))
                .isInstanceOf(ConflictException.class).hasMessage("Este código ya fue utilizado");
    }

    @Test
    void customerCancellationReleasesStock() {
        Product soda = createProduct(10, "10.00");
        Long orderId = creationService.create(customer.getId(), pickup(PaymentMethod.CASH, item(soda, 4))).order().id();
        assertThat(stockOf(soda)).isEqualTo(6);

        OrderResponse cancelled = orderService.cancelMine(customer.getId(), orderId, "Ya no lo necesito");

        assertThat(cancelled.status()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(cancelled.statusReason()).isEqualTo("Ya no lo necesito");
        assertThat(stockOf(soda)).isEqualTo(10);
        assertThat(movementRepository.findAll()).filteredOn(m -> orderId.equals(m.getReferenceId())
                        && m.getType() == MovementType.ORDER_RELEASE)
                .singleElement().satisfies(m -> assertThat(m.getQuantity()).isEqualTo(4));
        assertThat(notificationTypes(seller)).contains(NotificationType.ORDER_CANCELLED);
        assertThatThrownBy(() -> orderService.cancelMine(customer.getId(), orderId, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void invalidTransitionsAreRejected() {
        Product soda = createProduct(10, "10.00");
        Long orderId = creationService.create(customer.getId(), pickup(PaymentMethod.CASH, item(soda, 1))).order().id();

        assertThatThrownBy(() -> advance(orderId, OrderStatus.READY_FOR_PICKUP))
                .isInstanceOf(ConflictException.class)
                .hasMessage("No se puede cambiar el pedido de 'Confirmado' a 'Listo para recoger'");
        assertThatThrownBy(() -> advance(orderId, OrderStatus.DELIVERED))
                .isInstanceOf(ConflictException.class).hasMessageContaining("escanea el código QR");
        assertThatThrownBy(() -> storeOrderService.updateStatus(seller.getId(), orderId,
                new UpdateOrderStatusRequest(OrderStatus.REJECTED, " ")))
                .isInstanceOf(BadRequestException.class);
        advance(orderId, OrderStatus.PREPARING);
        assertThatThrownBy(() -> orderService.cancelMine(customer.getId(), orderId, null))
                .isInstanceOf(ConflictException.class).hasMessageContaining("Ya no puedes cancelar");

        OrderResponse cancelled = storeOrderService.updateStatus(seller.getId(), orderId,
                new UpdateOrderStatusRequest(OrderStatus.CANCELLED, "Producto dañado"));
        assertThat(cancelled.status()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(stockOf(soda)).isEqualTo(10);
        assertThatThrownBy(() -> advance(orderId, OrderStatus.PREPARING))
                .isInstanceOf(ConflictException.class).hasMessageContaining("no admite más cambios");
    }

    @Test
    void ordersAreIsolatedBetweenStoresAndCustomers() {
        Product soda = createProduct(10, "10.00");
        Long orderId = creationService.create(customer.getId(), pickup(PaymentMethod.CASH, item(soda, 1))).order().id();
        OrderQrResponse qr = orderService.getMyQr(customer.getId(), orderId);
        advance(orderId, OrderStatus.PREPARING);
        advance(orderId, OrderStatus.READY_FOR_PICKUP);

        User otherSeller = createUser(Role.SELLER);
        storeRepository.save(Store.builder().owner(otherSeller).name("Otra tienda").address("Calle 2").build());
        User otherCustomer = createUser(Role.CUSTOMER);

        assertThatThrownBy(() -> storeOrderService.confirmDelivery(otherSeller.getId(),
                new DeliveryCodeRequest(qr.qrToken(), null))).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> storeOrderService.previewDelivery(otherSeller.getId(),
                new DeliveryCodeRequest(null, qr.backupCode()))).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> storeOrderService.findStoreOrder(otherSeller.getId(), orderId))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> orderService.findMineById(otherCustomer.getId(), orderId))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> orderService.getMyQr(otherCustomer.getId(), orderId))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThat(storeOrderService.confirmDelivery(seller.getId(), new DeliveryCodeRequest(qr.qrToken(), null))
                .status()).isEqualTo(OrderStatus.DELIVERED);
    }

    @Test
    void httpEndpointsHideQrAndMapErrors() throws Exception {
        Product soda = createProduct(10, "10.00");
        String customerToken = token(customer);
        String sellerToken = token(seller);
        String clientOrderId = "web-" + UUID.randomUUID();
        String body = """
                {"clientOrderId":"%s","storeId":%d,"items":[{"productId":%d,"quantity":2}],
                 "paymentMethod":"ONLINE","deliveryType":"PICKUP","contactPhone":"7771234567"}
                """.formatted(clientOrderId, store.getId(), soda.getId());

        String created = mockMvc.perform(post("/api/orders").header(HttpHeaders.AUTHORIZATION, customerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_CONFIRMATION"))
                .andExpect(jsonPath("$.data.qrToken").doesNotExist())
                .andExpect(jsonPath("$.data.backupCode").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        Long orderId = Long.valueOf(created.replaceAll("(?s).*?\"data\":\\{\"id\":(\\d+).*", "$1"));

        mockMvc.perform(post("/api/orders").header(HttpHeaders.AUTHORIZATION, customerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(orderId));
        mockMvc.perform(post("/api/orders").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());

        String declined = """
                {"cardNumber":"%s","expMonth":12,"expYear":%d,"cvv":"123","holderName":"Ana Pérez"}
                """.formatted(DECLINED_CARD, Year.now().getValue() + 2);
        mockMvc.perform(post("/api/orders/{id}/payments", orderId).header(HttpHeaders.AUTHORIZATION, customerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(declined))
                .andExpect(status().isPaymentRequired())
                .andExpect(jsonPath("$.error").value(true))
                .andExpect(jsonPath("$.data.paymentStatus").value("FAILED"));
        mockMvc.perform(post("/api/orders/{id}/payments", orderId).header(HttpHeaders.AUTHORIZATION, customerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(declined.replace(DECLINED_CARD, "4242424242424242")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.data.qrToken").doesNotExist());

        mockMvc.perform(get("/api/orders/my/{id}/qr", orderId).header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.qrToken").isNotEmpty())
                .andExpect(jsonPath("$.data.backupCode").isNotEmpty());
        mockMvc.perform(get("/api/orders/store/{id}", orderId).header(HttpHeaders.AUTHORIZATION, sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.contactPhone").value("7771234567"))
                .andExpect(jsonPath("$.data.customerName").value("Prueba Pedidos"))
                .andExpect(jsonPath("$.data.qrToken").doesNotExist());
        mockMvc.perform(patch("/api/orders/store/{id}/status", orderId).header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"OUT_FOR_DELIVERY\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value(true));
        mockMvc.perform(post("/api/orders/store/delivery").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"backupCode\":\"ABCDEFGH\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/orders").header(HttpHeaders.AUTHORIZATION, sellerToken))
                .andExpect(status().isForbidden());
    }

    private void advance(Long orderId, OrderStatus target) {
        storeOrderService.updateStatus(seller.getId(), orderId, new UpdateOrderStatusRequest(target, null));
    }

    private CreateOrderRequest pickup(PaymentMethod paymentMethod, OrderItemRequest... items) {
        return new CreateOrderRequest("ord-" + UUID.randomUUID(), store.getId(), List.of(items), paymentMethod,
                DeliveryType.PICKUP, null, null, null, null, null, "7771234567", null);
    }

    private CreateOrderRequest delivery(PaymentMethod paymentMethod, OrderItemRequest... items) {
        return new CreateOrderRequest("ord-" + UUID.randomUUID(), store.getId(), List.of(items), paymentMethod,
                DeliveryType.DELIVERY, 18.85, -99.2, "Av. Universidad 10, Col. Centro",
                "/api/public/files/fachada.jpg", "Portón verde", "7771234567", null);
    }

    private OrderItemRequest item(Product product, int quantity) {
        return new OrderItemRequest(product.getId(), quantity);
    }

    private PaymentRequest card(String number) {
        return new PaymentRequest(number, 12, Year.now().getValue() + 2, "123", "Ana Pérez");
    }

    private Product createProduct(int stock, String price) {
        return productRepository.save(Product.builder()
                .store(store)
                .category(category)
                .name("Producto " + UUID.randomUUID())
                .price(new BigDecimal(price))
                .stock(stock)
                .build());
    }

    private int stockOf(Product product) {
        return productRepository.findById(product.getId()).orElseThrow().getStock();
    }

    private List<NotificationType> notificationTypes(User user) {
        return notificationRepository.findByRecipientId(user.getId(), Pageable.unpaged()).getContent().stream()
                .map(Notification::getType)
                .toList();
    }

    private User createUser(Role role) {
        return userRepository.save(User.builder()
                .name("Prueba")
                .lastName("Pedidos")
                .email(role.name().toLowerCase() + "-" + UUID.randomUUID() + "@test.mx")
                .password("x")
                .role(role)
                .build());
    }

    private String token(User user) {
        return "Bearer " + jwtService.generateToken(UserPrincipal.from(user));
    }
}
