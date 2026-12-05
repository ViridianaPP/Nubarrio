package utez.edu.mx.back.notification.controller;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.notification.controller.dto.NotificationResponse;
import utez.edu.mx.back.notification.controller.dto.UnreadCountResponse;
import utez.edu.mx.back.notification.service.NotificationService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public ApiResponse<PageResponse<NotificationResponse>> findMine(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(notificationService.findMine(principal.getId(), unreadOnly, page, size),
                "Notificaciones obtenidas correctamente");
    }

    @GetMapping("/unread-count")
    public ApiResponse<UnreadCountResponse> countUnread(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(notificationService.countUnread(principal.getId()),
                "Conteo de notificaciones no leídas obtenido correctamente");
    }

    @PatchMapping("/{id}/read")
    public ApiResponse<NotificationResponse> markAsRead(@PathVariable Long id,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(notificationService.markAsRead(principal.getId(), id),
                "Notificación marcada como leída");
    }

    @PatchMapping("/read-all")
    public ApiResponse<UnreadCountResponse> markAllAsRead(@AuthenticationPrincipal UserPrincipal principal) {
        int updated = notificationService.markAllAsRead(principal.getId());
        return ApiResponse.ok(new UnreadCountResponse(0),
                updated == 1 ? "Se marcó 1 notificación como leída"
                        : "Se marcaron " + updated + " notificaciones como leídas");
    }
}
