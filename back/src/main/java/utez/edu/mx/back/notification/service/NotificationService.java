package utez.edu.mx.back.notification.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.notification.controller.dto.NotificationResponse;
import utez.edu.mx.back.notification.controller.dto.UnreadCountResponse;
import utez.edu.mx.back.notification.model.Notification;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.repository.NotificationRepository;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.utils.PageResponse;

import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    private static final int TITLE_MAX_LENGTH = 150;
    private static final int MESSAGE_MAX_LENGTH = 500;
    private static final int REFERENCE_TYPE_MAX_LENGTH = 30;

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * Guarda una notificación in-app para el destinatario dentro de la transacción actual (o en una nueva si no
     * existe) y programa el envío Web Push para después del commit. Si la transacción del llamador se revierte, la
     * notificación tampoco se guarda y no se envía ningún push.
     *
     * @param recipientId   id del usuario que recibe la notificación
     * @param type          tipo de notificación
     * @param title         título corto (se recorta a 150 caracteres)
     * @param message       mensaje (se recorta a 500 caracteres)
     * @param referenceType tipo de entidad relacionada: ORDER, PRODUCT, SALE, STORE (opcional)
     * @param referenceId   id de la entidad relacionada (opcional)
     */
    @Transactional
    public void notify(Long recipientId, NotificationType type, String title, String message,
                       String referenceType, Long referenceId) {
        Optional<User> recipient = recipientId == null ? Optional.empty() : userRepository.findById(recipientId);
        if (recipient.isEmpty()) {
            log.warn("Notification {} skipped: recipient {} does not exist", type, recipientId);
            return;
        }
        Notification notification = notificationRepository.save(Notification.builder()
                .recipient(recipient.get())
                .type(type)
                .title(truncate(title, TITLE_MAX_LENGTH))
                .message(truncate(message, MESSAGE_MAX_LENGTH))
                .referenceType(truncate(referenceType, REFERENCE_TYPE_MAX_LENGTH))
                .referenceId(referenceId)
                .read(false)
                .build());
        eventPublisher.publishEvent(new NotificationCreatedEvent(
                notification.getId(),
                recipientId,
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getReferenceType(),
                notification.getReferenceId()
        ));
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> findMine(Long userId, boolean unreadOnly, int page, int size) {
        PageRequest pageable = PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        return PageResponse.from(unreadOnly
                        ? notificationRepository.findByRecipientIdAndReadFalse(userId, pageable)
                        : notificationRepository.findByRecipientId(userId, pageable),
                NotificationMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse countUnread(Long userId) {
        return new UnreadCountResponse(notificationRepository.countByRecipientIdAndReadFalse(userId));
    }

    @Transactional
    public NotificationResponse markAsRead(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findByIdAndRecipientId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No se encontró la notificación con id " + notificationId));
        if (!notification.isRead()) {
            notification.setRead(true);
            notificationRepository.save(notification);
        }
        return NotificationMapper.toResponse(notification);
    }

    @Transactional
    public int markAllAsRead(Long userId) {
        return notificationRepository.markAllAsRead(userId);
    }

    private String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    }
}
