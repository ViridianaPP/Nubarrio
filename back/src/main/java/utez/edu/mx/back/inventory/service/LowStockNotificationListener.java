package utez.edu.mx.back.inventory.service;

import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.service.NotificationService;

@Component
@RequiredArgsConstructor
public class LowStockNotificationListener {

    private static final String REFERENCE_PRODUCT = "PRODUCT";

    private final NotificationService notificationService;

    /**
     * Se ejecuta de forma síncrona dentro de la transacción del movimiento: si esta se revierte, la notificación
     * tampoco se guarda. El push lo envía NotificationService después del commit.
     */
    @EventListener
    public void onLowStock(LowStockEvent event) {
        notificationService.notify(
                event.ownerId(),
                NotificationType.LOW_STOCK,
                "Existencias bajas",
                event.productName() + " tiene " + event.stock() + " unidades (mínimo " + event.minStock() + ")",
                REFERENCE_PRODUCT,
                event.productId()
        );
    }
}
