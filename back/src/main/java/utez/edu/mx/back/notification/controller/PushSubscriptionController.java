package utez.edu.mx.back.notification.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.notification.controller.dto.DeletePushSubscriptionRequest;
import utez.edu.mx.back.notification.controller.dto.PushSubscriptionRequest;
import utez.edu.mx.back.notification.controller.dto.PushSubscriptionResponse;
import utez.edu.mx.back.notification.controller.dto.VapidPublicKeyResponse;
import utez.edu.mx.back.notification.service.PushSubscriptionService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.utils.ApiResponse;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PushSubscriptionController {

    private final PushSubscriptionService pushSubscriptionService;

    @GetMapping("/public/push/vapid-public-key")
    public ApiResponse<VapidPublicKeyResponse> getVapidPublicKey() {
        VapidPublicKeyResponse response = pushSubscriptionService.getVapidPublicKey();
        return ApiResponse.ok(response, response.enabled()
                ? "Llave pública VAPID obtenida correctamente"
                : "Las notificaciones push no están habilitadas en el servidor");
    }

    @PostMapping("/push/subscriptions")
    public ApiResponse<PushSubscriptionResponse> subscribe(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PushSubscriptionRequest request,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return ApiResponse.ok(pushSubscriptionService.subscribe(principal.getId(), request, userAgent),
                "Suscripción push registrada correctamente");
    }

    @DeleteMapping("/push/subscriptions")
    public ApiResponse<Void> unsubscribe(@AuthenticationPrincipal UserPrincipal principal,
                                         @Valid @RequestBody DeletePushSubscriptionRequest request) {
        pushSubscriptionService.unsubscribe(principal.getId(), request.endpoint());
        return ApiResponse.ok("Suscripción push eliminada correctamente");
    }
}
