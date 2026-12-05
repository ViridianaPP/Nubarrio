package utez.edu.mx.back.notification.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.notification.controller.dto.PushSubscriptionRequest;
import utez.edu.mx.back.notification.controller.dto.PushSubscriptionResponse;
import utez.edu.mx.back.notification.controller.dto.VapidPublicKeyResponse;
import utez.edu.mx.back.notification.model.PushSubscription;
import utez.edu.mx.back.notification.repository.PushSubscriptionRepository;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;

import java.net.URI;
import java.util.Base64;

@Service
@RequiredArgsConstructor
public class PushSubscriptionService {

    private static final int P256DH_LENGTH = 65;
    private static final int AUTH_LENGTH = 16;
    private static final int USER_AGENT_MAX_LENGTH = 255;

    private final PushSubscriptionRepository pushSubscriptionRepository;
    private final UserRepository userRepository;
    private final WebPushService webPushService;

    public VapidPublicKeyResponse getVapidPublicKey() {
        return new VapidPublicKeyResponse(webPushService.isEnabled(), webPushService.getPublicKey());
    }

    /**
     * Registra la suscripción del navegador. Si el endpoint ya existe (por ejemplo, otro usuario inició sesión en el
     * mismo navegador) se reasigna al usuario actual y se actualizan sus llaves.
     */
    @Transactional
    public PushSubscriptionResponse subscribe(Long userId, PushSubscriptionRequest request, String userAgent) {
        String endpoint = request.endpoint().trim();
        validateEndpoint(endpoint);
        validateKey(request.keys().p256dh(), P256DH_LENGTH);
        validateKey(request.keys().auth(), AUTH_LENGTH);

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró el usuario con id " + userId));
        PushSubscription subscription = pushSubscriptionRepository.findByEndpoint(endpoint)
                .orElseGet(() -> PushSubscription.builder().endpoint(endpoint).build());
        subscription.setUser(user);
        subscription.setP256dh(request.keys().p256dh().trim());
        subscription.setAuth(request.keys().auth().trim());
        subscription.setUserAgent(normalizeUserAgent(userAgent));
        return NotificationMapper.toResponse(pushSubscriptionRepository.saveAndFlush(subscription));
    }

    @Transactional
    public void unsubscribe(Long userId, String endpoint) {
        PushSubscription subscription = pushSubscriptionRepository.findByEndpointAndUserId(endpoint.trim(), userId)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró la suscripción push"));
        pushSubscriptionRepository.delete(subscription);
    }

    private void validateEndpoint(String endpoint) {
        try {
            URI uri = URI.create(endpoint);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
                throw new BadRequestException("El endpoint debe ser una URL https válida");
            }
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("El endpoint debe ser una URL https válida");
        }
    }

    private void validateKey(String key, int expectedLength) {
        try {
            byte[] decoded = Base64.getUrlDecoder().decode(key.trim());
            boolean valid = decoded.length == expectedLength
                    && (expectedLength != P256DH_LENGTH || decoded[0] == 0x04);
            if (!valid) {
                throw new BadRequestException("Las llaves de la suscripción push no son válidas");
            }
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Las llaves de la suscripción push no son válidas");
        }
    }

    private String normalizeUserAgent(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return null;
        }
        String trimmed = userAgent.trim();
        return trimmed.length() > USER_AGENT_MAX_LENGTH ? trimmed.substring(0, USER_AGENT_MAX_LENGTH) : trimmed;
    }
}
