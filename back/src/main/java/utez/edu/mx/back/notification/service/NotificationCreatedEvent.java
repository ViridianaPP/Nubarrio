package utez.edu.mx.back.notification.service;

import utez.edu.mx.back.notification.model.NotificationType;

/**
 * Se publica al guardar una notificación. El envío Web Push escucha este evento después del commit.
 */
public record NotificationCreatedEvent(
        Long notificationId,
        Long recipientId,
        NotificationType type,
        String title,
        String message,
        String referenceType,
        Long referenceId
) {
}
