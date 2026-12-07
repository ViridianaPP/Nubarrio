package utez.edu.mx.back.notification.service;

import utez.edu.mx.back.notification.controller.dto.NotificationResponse;
import utez.edu.mx.back.notification.controller.dto.PushSubscriptionResponse;
import utez.edu.mx.back.notification.model.Notification;
import utez.edu.mx.back.notification.model.PushSubscription;

public final class NotificationMapper {

    private NotificationMapper() {
    }

    public static NotificationResponse toResponse(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getReferenceType(),
                notification.getReferenceId(),
                notification.isRead(),
                notification.getCreatedAt()
        );
    }

    public static PushSubscriptionResponse toResponse(PushSubscription subscription) {
        return new PushSubscriptionResponse(
                subscription.getId(),
                subscription.getEndpoint(),
                subscription.getUserAgent(),
                subscription.getCreatedAt()
        );
    }
}
