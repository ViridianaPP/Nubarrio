package utez.edu.mx.back.notification.service;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import nl.martijndwars.webpush.AbstractPushService;
import nl.martijndwars.webpush.Encoding;
import nl.martijndwars.webpush.HttpRequest;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.Utils;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.jose4j.lang.JoseException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;
import utez.edu.mx.back.notification.model.PushSubscription;
import utez.edu.mx.back.notification.repository.PushSubscriptionRepository;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.Security;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Envía notificaciones Web Push cifradas (aes128gcm) y firmadas con VAPID. La librería web-push solo se usa para
 * cifrar y firmar; el envío HTTP se hace con {@link java.net.http.HttpClient}.
 */
@Slf4j
@Service
public class WebPushService {

    private static final int TTL_SECONDS = 24 * 60 * 60;
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(10);
    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(15);
    private static final int MAX_LOGGED_BODY_LENGTH = 300;
    private static final Set<String> RESTRICTED_HEADERS = Set.of("content-length", "host", "connection", "expect",
            "upgrade");

    private final PushSubscriptionRepository pushSubscriptionRepository;
    private final JsonMapper jsonMapper;
    private final String publicKey;
    private final String privateKey;
    private final String subject;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(CONNECT_TIMEOUT)
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    private VapidRequestFactory requestFactory;

    public WebPushService(PushSubscriptionRepository pushSubscriptionRepository,
                          JsonMapper jsonMapper,
                          @Value("${app.push.vapid.public-key:}") String publicKey,
                          @Value("${app.push.vapid.private-key:}") String privateKey,
                          @Value("${app.push.vapid.subject:}") String subject) {
        this.pushSubscriptionRepository = pushSubscriptionRepository;
        this.jsonMapper = jsonMapper;
        this.publicKey = publicKey == null ? "" : publicKey.trim();
        this.privateKey = privateKey == null ? "" : privateKey.trim();
        this.subject = subject == null ? "" : subject.trim();
    }

    @PostConstruct
    void init() {
        if (publicKey.isEmpty() || privateKey.isEmpty() || subject.isEmpty()) {
            log.warn("Web Push disabled: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT must be configured. "
                    + "Only in-app notifications will be available");
            return;
        }
        if (!subject.startsWith("mailto:") && !subject.startsWith("https://")) {
            log.warn("Web Push disabled: VAPID_SUBJECT must start with 'mailto:' or 'https://'");
            return;
        }
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
        try {
            VapidRequestFactory factory = new VapidRequestFactory(publicKey, privateKey, subject);
            if (!Utils.verifyKeyPair(factory.getPrivateKey(), factory.getPublicKey())) {
                log.warn("Web Push disabled: VAPID public and private keys do not match");
                return;
            }
            requestFactory = factory;
            log.info("Web Push enabled with VAPID subject {}", subject);
        } catch (GeneralSecurityException | RuntimeException | LinkageError ex) {
            log.warn("Web Push disabled: invalid VAPID keys or crypto setup ({})", ex.toString());
        }
    }

    public boolean isEnabled() {
        return requestFactory != null;
    }

    public String getPublicKey() {
        return isEnabled() ? publicKey : null;
    }

    /**
     * Envía el push a todas las suscripciones del usuario. Nunca lanza excepciones: los errores se registran y las
     * suscripciones que el servicio de push reporta como inexistentes (404/410) se eliminan.
     */
    public void sendToUser(Long userId, NotificationCreatedEvent event) {
        if (!isEnabled()) {
            return;
        }
        List<PushSubscription> subscriptions = pushSubscriptionRepository.findByUserId(userId);
        if (subscriptions.isEmpty()) {
            return;
        }
        byte[] payload = buildPayload(event);
        for (PushSubscription subscription : subscriptions) {
            send(subscription, payload);
        }
    }

    private void send(PushSubscription subscription, byte[] payload) {
        String host = hostOf(subscription.getEndpoint());
        try {
            Notification notification = new Notification(subscription.getEndpoint(), subscription.getP256dh(),
                    subscription.getAuth(), payload, TTL_SECONDS);
            HttpRequest prepared = requestFactory.prepare(notification);

            java.net.http.HttpRequest.Builder builder = java.net.http.HttpRequest.newBuilder()
                    .uri(URI.create(prepared.getUrl()))
                    .timeout(REQUEST_TIMEOUT)
                    .POST(java.net.http.HttpRequest.BodyPublishers.ofByteArray(
                            prepared.getBody() == null ? new byte[0] : prepared.getBody()));
            prepared.getHeaders().forEach((name, value) -> {
                if (!RESTRICTED_HEADERS.contains(name.toLowerCase(Locale.ROOT))) {
                    builder.header(name, value);
                }
            });

            HttpResponse<String> response = httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            int status = response.statusCode();
            if (status >= 200 && status < 300) {
                log.debug("Web Push sent to subscription {} ({})", subscription.getId(), host);
            } else if (status == 404 || status == 410) {
                pushSubscriptionRepository.deleteById(subscription.getId());
                log.info("Web Push subscription {} ({}) expired with status {} and was removed",
                        subscription.getId(), host, status);
            } else {
                log.warn("Web Push to subscription {} ({}) failed with status {}: {}",
                        subscription.getId(), host, status, abbreviate(response.body()));
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("Web Push to subscription {} ({}) was interrupted", subscription.getId(), host);
        } catch (GeneralSecurityException | IOException | JoseException | RuntimeException | LinkageError ex) {
            log.warn("Web Push to subscription {} ({}) failed: {}", subscription.getId(), host, ex.toString());
        }
    }

    private byte[] buildPayload(NotificationCreatedEvent event) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("notificationId", event.notificationId());
        payload.put("type", event.type());
        payload.put("title", event.title());
        payload.put("body", event.message());
        payload.put("referenceType", event.referenceType());
        payload.put("referenceId", event.referenceId());
        return jsonMapper.writeValueAsString(payload).getBytes(StandardCharsets.UTF_8);
    }

    private String hostOf(String endpoint) {
        try {
            return URI.create(endpoint).getHost();
        } catch (IllegalArgumentException ex) {
            return "endpoint inválido";
        }
    }

    private String abbreviate(String value) {
        if (value == null) {
            return "";
        }
        return value.length() > MAX_LOGGED_BODY_LENGTH ? value.substring(0, MAX_LOGGED_BODY_LENGTH) + "..." : value;
    }

    private static final class VapidRequestFactory extends AbstractPushService<VapidRequestFactory> {

        private VapidRequestFactory(String publicKey, String privateKey, String subject)
                throws GeneralSecurityException {
            super(publicKey, privateKey, subject);
        }

        private HttpRequest prepare(Notification notification)
                throws GeneralSecurityException, IOException, JoseException {
            return prepareRequest(notification, Encoding.AES128GCM);
        }
    }
}
