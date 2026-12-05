package utez.edu.mx.back.inventory.service;

/**
 * Evento publicado por {@link InventoryService} cuando el stock de un producto cruza su mínimo
 * (stock anterior &gt; mínimo y stock nuevo &lt;= mínimo). Se publica de forma síncrona dentro de la transacción
 * del movimiento: un {@code @EventListener} participa en ella y un {@code @TransactionalEventListener} se ejecuta
 * solo si la transacción confirma.
 *
 * @param storeId     tienda del producto
 * @param ownerId     id del vendedor dueño de la tienda (destinatario de la notificación)
 * @param productId   producto afectado
 * @param productName nombre del producto
 * @param stock       stock resultante
 * @param minStock    stock mínimo configurado
 */
public record LowStockEvent(
        Long storeId,
        Long ownerId,
        Long productId,
        String productName,
        int stock,
        int minStock
) {
}
