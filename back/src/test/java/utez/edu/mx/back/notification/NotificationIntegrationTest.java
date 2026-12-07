package utez.edu.mx.back.notification;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.repository.NotificationRepository;
import utez.edu.mx.back.notification.repository.PushSubscriptionRepository;
import utez.edu.mx.back.notification.service.NotificationService;
import utez.edu.mx.back.security.JwtService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.service.UserService;

import java.util.Base64;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NotificationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private PushSubscriptionRepository pushSubscriptionRepository;

    @Autowired
    private UserService userService;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private User seller;
    private User customer;
    private String sellerToken;
    private String customerToken;

    @BeforeEach
    void setUp() {
        seller = createUser(Role.SELLER);
        customer = createUser(Role.CUSTOMER);
        sellerToken = "Bearer " + jwtService.generateToken(UserPrincipal.from(seller));
        customerToken = "Bearer " + jwtService.generateToken(UserPrincipal.from(customer));
    }

    @Test
    void notifyCreatesNotificationVisibleOnlyToRecipient() throws Exception {
        notificationService.notify(seller.getId(), NotificationType.NEW_ORDER, "Nuevo pedido",
                "Recibiste el pedido #10", "ORDER", 10L);
        notificationService.notify(seller.getId(), NotificationType.LOW_STOCK, "Stock bajo",
                "Quedan 2 piezas de Coca-Cola 600 ml", "PRODUCT", 5L);

        mockMvc.perform(get("/api/notifications").header(HttpHeaders.AUTHORIZATION, sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.error").value(false))
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.content[0].type").value("LOW_STOCK"))
                .andExpect(jsonPath("$.data.content[0].read").value(false))
                .andExpect(jsonPath("$.data.content[1].referenceType").value("ORDER"))
                .andExpect(jsonPath("$.data.content[1].referenceId").value(10));

        mockMvc.perform(get("/api/notifications").header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        mockMvc.perform(get("/api/notifications/unread-count").header(HttpHeaders.AUTHORIZATION, sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count").value(2));
    }

    @Test
    void markAsReadAndReadAllUpdateUnreadCount() throws Exception {
        notificationService.notify(customer.getId(), NotificationType.ORDER_CONFIRMED, "Pedido confirmado",
                "Tu pedido fue confirmado", "ORDER", 1L);
        notificationService.notify(customer.getId(), NotificationType.ORDER_READY, "Pedido listo",
                "Tu pedido está listo", "ORDER", 1L);
        notificationService.notify(customer.getId(), NotificationType.ORDER_DELIVERED, "Pedido entregado",
                "Tu pedido fue entregado", "ORDER", 1L);
        Long firstId = notificationRepository.findByRecipientId(customer.getId(),
                org.springframework.data.domain.Pageable.unpaged()).getContent().getFirst().getId();

        mockMvc.perform(patch("/api/notifications/{id}/read", firstId)
                        .header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(firstId))
                .andExpect(jsonPath("$.data.read").value(true));

        mockMvc.perform(get("/api/notifications/unread-count").header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(jsonPath("$.data.count").value(2));

        mockMvc.perform(get("/api/notifications").param("unreadOnly", "true")
                        .header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(jsonPath("$.data.totalElements").value(2));

        mockMvc.perform(patch("/api/notifications/read-all").header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Se marcaron 2 notificaciones como leídas"));

        mockMvc.perform(get("/api/notifications/unread-count").header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(jsonPath("$.data.count").value(0));
    }

    @Test
    void userCannotMarkAnotherUsersNotification() throws Exception {
        notificationService.notify(seller.getId(), NotificationType.SYNC_CONFLICT, "Conflicto de sincronización",
                "Una venta offline no tenía stock suficiente", "SALE", 3L);
        Long id = notificationRepository.findByRecipientId(seller.getId(),
                org.springframework.data.domain.Pageable.unpaged()).getContent().getFirst().getId();

        mockMvc.perform(patch("/api/notifications/{id}/read", id).header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value(true))
                .andExpect(jsonPath("$.status").value(404));

        assertThat(notificationRepository.findById(id)).get().extracting(n -> n.isRead()).isEqualTo(false);
    }

    @Test
    void notificationIsDiscardedWhenCallerTransactionRollsBack() {
        transactionTemplate.executeWithoutResult(tx -> {
            notificationService.notify(customer.getId(), NotificationType.PAYMENT_APPROVED, "Pago aprobado",
                    "Tu pago fue aprobado", "ORDER", 7L);
            tx.setRollbackOnly();
        });

        assertThat(notificationService.countUnread(customer.getId()).count()).isZero();
    }

    @Test
    void endpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/notifications")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/notifications/unread-count")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/push/subscriptions")).andExpect(status().isUnauthorized());
    }

    @Test
    void vapidPublicKeyIsPublicAndDisabledWithoutKeys() throws Exception {
        mockMvc.perform(get("/api/public/push/vapid-public-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false))
                .andExpect(jsonPath("$.data.publicKey").doesNotExist());
    }

    @Test
    void subscriptionIsReassignedToCurrentUserAndCanBeDeleted() throws Exception {
        String endpoint = "https://push.example.com/send/" + UUID.randomUUID();
        String p256dh = Base64.getUrlEncoder().withoutPadding().encodeToString(uncompressedPoint());
        String auth = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[16]);
        String body = """
                {"endpoint":"%s","expirationTime":null,"keys":{"p256dh":"%s","auth":"%s"}}
                """.formatted(endpoint, p256dh, auth);

        mockMvc.perform(post("/api/push/subscriptions").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.endpoint").value(endpoint));

        mockMvc.perform(post("/api/push/subscriptions").header(HttpHeaders.AUTHORIZATION, customerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());

        assertThat(pushSubscriptionRepository.findByUserId(seller.getId())).isEmpty();
        assertThat(pushSubscriptionRepository.findByUserId(customer.getId())).hasSize(1);

        String deleteBody = "{\"endpoint\":\"%s\"}".formatted(endpoint);
        mockMvc.perform(delete("/api/push/subscriptions").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(deleteBody))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/push/subscriptions").header(HttpHeaders.AUTHORIZATION, customerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(deleteBody))
                .andExpect(status().isOk());

        assertThat(pushSubscriptionRepository.findByEndpoint(endpoint)).isEmpty();
    }

    @Test
    void subscriptionWithInvalidDataIsRejected() throws Exception {
        String body = """
                {"endpoint":"http://insecure.example.com/x","keys":{"p256dh":"abc","auth":"abc"}}
                """;
        mockMvc.perform(post("/api/push/subscriptions").header(HttpHeaders.AUTHORIZATION, sellerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.endpoint").exists());
    }

    private User createUser(Role role) {
        String email = role.name().toLowerCase() + "-" + UUID.randomUUID() + "@test.mx";
        return userService.createAccount("Prueba", "Notificaciones", email, "Password123", null, role);
    }

    private byte[] uncompressedPoint() {
        byte[] point = new byte[65];
        point[0] = 0x04;
        return point;
    }
}
