package utez.edu.mx.back.notification.controller.dto;

import java.time.LocalDateTime;

public record PushSubscriptionResponse(
        Long id,
        String endpoint,
        String userAgent,
        LocalDateTime createdAt
) {
}
