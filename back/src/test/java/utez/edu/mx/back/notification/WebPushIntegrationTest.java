package utez.edu.mx.back.notification;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.model.PushSubscription;
import utez.edu.mx.back.notification.repository.PushSubscriptionRepository;
import utez.edu.mx.back.notification.service.NotificationService;
import utez.edu.mx.back.notification.service.WebPushService;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.service.UserService;

import java.io.IOException;
import java.math.BigInteger;
import java.net.InetSocketAddress;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifica el envío real (cifrado aes128gcm + firma VAPID) contra un servicio de push falso local.
 */
@SpringBootTest
@ActiveProfiles("test")
class WebPushIntegrationTest {

    private static final KeyPair VAPID_KEYS = generateKeyPair();
    private static final Map<String, Map<String, String>> RECEIVED = new ConcurrentHashMap<>();
    private static final HttpServer PUSH_SERVER = startPushServer();

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private WebPushService webPushService;

    @Autowired
    private PushSubscriptionRepository pushSubscriptionRepository;

    @Autowired
    private UserService userService;

    @DynamicPropertySource
    static void vapidProperties(DynamicPropertyRegistry registry) {
        registry.add("app.push.vapid.public-key", () -> encode(rawPublicKey((ECPublicKey) VAPID_KEYS.getPublic())));
        registry.add("app.push.vapid.private-key", () -> encode(rawPrivateKey((ECPrivateKey) VAPID_KEYS.getPrivate())));
        registry.add("app.push.vapid.subject", () -> "mailto:pruebas@nubarrio.mx");
    }

    @AfterAll
    static void stopServer() {
        PUSH_SERVER.stop(0);
    }

    @Test
    void sendsPushAfterCommitAndRemovesExpiredSubscriptions() throws Exception {
        assertThat(webPushService.isEnabled()).isTrue();
        User user = userService.createAccount("Push", "Prueba", "push-" + UUID.randomUUID() + "@test.mx",
                "Password123", null, Role.CUSTOMER);
        PushSubscription ok = subscribe(user, "ok");
        PushSubscription gone = subscribe(user, "gone");
        PushSubscription failing = subscribe(user, "error");

        notificationService.notify(user.getId(), NotificationType.ORDER_READY, "Pedido listo",
                "Tu pedido está listo para recoger", "ORDER", 99L);

        long deadline = System.currentTimeMillis() + 10_000;
        while ((RECEIVED.size() < 3 || pushSubscriptionRepository.existsById(gone.getId()))
                && System.currentTimeMillis() < deadline) {
            Thread.sleep(100);
        }

        Map<String, String> headers = RECEIVED.get("/push/ok");
        assertThat(headers).isNotNull();
        assertThat(headers.get("content-encoding")).isEqualTo("aes128gcm");
        assertThat(headers.get("authorization")).startsWith("vapid t=")
                .contains("k=" + webPushService.getPublicKey());
        assertThat(headers.get("ttl")).isNotBlank();
        assertThat(RECEIVED).containsKeys("/push/gone", "/push/error");

        assertThat(pushSubscriptionRepository.existsById(ok.getId())).isTrue();
        assertThat(pushSubscriptionRepository.existsById(gone.getId())).isFalse();
        assertThat(pushSubscriptionRepository.existsById(failing.getId())).isTrue();
    }

    private PushSubscription subscribe(User user, String path) {
        KeyPair browserKeys = generateKeyPair();
        byte[] auth = new byte[16];
        new SecureRandom().nextBytes(auth);
        return pushSubscriptionRepository.save(PushSubscription.builder()
                .user(user)
                .endpoint("http://localhost:" + PUSH_SERVER.getAddress().getPort() + "/push/" + path)
                .p256dh(encode(rawPublicKey((ECPublicKey) browserKeys.getPublic())))
                .auth(encode(auth))
                .build());
    }

    private static HttpServer startPushServer() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
            server.createContext("/push/", exchange -> {
                String path = exchange.getRequestURI().getPath();
                Map<String, String> headers = new ConcurrentHashMap<>();
                exchange.getRequestHeaders().forEach((name, values) ->
                        headers.put(name.toLowerCase(), String.join(",", values)));
                exchange.getRequestBody().readAllBytes();
                RECEIVED.put(path, headers);
                int status = path.endsWith("/gone") ? 410 : path.endsWith("/error") ? 500 : 201;
                exchange.sendResponseHeaders(status, -1);
                exchange.close();
            });
            server.start();
            return server;
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static KeyPair generateKeyPair() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
            generator.initialize(new ECGenParameterSpec("secp256r1"));
            return generator.generateKeyPair();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static byte[] rawPublicKey(ECPublicKey key) {
        byte[] raw = new byte[65];
        raw[0] = 0x04;
        System.arraycopy(toFixedLength(key.getW().getAffineX()), 0, raw, 1, 32);
        System.arraycopy(toFixedLength(key.getW().getAffineY()), 0, raw, 33, 32);
        return raw;
    }

    private static byte[] rawPrivateKey(ECPrivateKey key) {
        return toFixedLength(key.getS());
    }

    private static byte[] toFixedLength(BigInteger value) {
        byte[] bytes = value.toByteArray();
        byte[] result = new byte[32];
        int length = Math.min(bytes.length, 32);
        System.arraycopy(bytes, bytes.length - length, result, 32 - length, length);
        return result;
    }

    private static String encode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
