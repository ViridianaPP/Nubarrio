package utez.edu.mx.back.inventory.service;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.repository.InventoryMovementRepository;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.product.repository.ProductRepository;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.user.model.User;

import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.TreeSet;

@Service
@RequiredArgsConstructor
public class InventoryService {

    private final InventoryMovementRepository movementRepository;
    private final ProductRepository productRepository;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * Bloquea (SELECT ... FOR UPDATE) los productos indicados de una tienda, en orden ascendente de id para evitar
     * deadlocks. Debe llamarse dentro de una transacción existente; el bloqueo dura hasta que esta termina.
     * Los ids duplicados se ignoran. Incluye productos inactivos o eliminados: el llamador decide si los acepta.
     *
     * @param storeId    tienda a la que deben pertenecer todos los productos
     * @param productIds ids de los productos (sin nulos)
     * @return productos bloqueados ordenados por id ascendente, sin duplicados
     * @throws BadRequestException       si algún id es nulo
     * @throws ResourceNotFoundException si algún producto no existe o no pertenece a la tienda
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public List<Product> lockProducts(Long storeId, Collection<Long> productIds) {
        if (productIds == null || productIds.isEmpty()) {
            return List.of();
        }
        if (productIds.stream().anyMatch(Objects::isNull)) {
            throw new BadRequestException("El id del producto es obligatorio");
        }
        TreeSet<Long> ids = new TreeSet<>(productIds);
        List<Product> products = productRepository.lockAllByStoreIdAndIdIn(storeId, ids);
        if (products.size() != ids.size()) {
            ids.removeAll(products.stream().map(Product::getId).toList());
            throw new ResourceNotFoundException("No se encontró el producto con id " + ids.first());
        }
        return products;
    }

    /**
     * Aplica un cambio de stock a un producto previamente bloqueado con {@link #lockProducts} y registra el
     * movimiento. Debe llamarse dentro de la misma transacción que hizo el bloqueo. Si el stock cruza el mínimo
     * (anterior &gt; mínimo y nuevo &lt;= mínimo) publica un {@link LowStockEvent}.
     *
     * @param lockedProduct producto bloqueado
     * @param type          tipo de movimiento
     * @param delta         cantidad con signo: positiva entra, negativa sale
     * @param reason        motivo (opcional)
     * @param referenceType origen: {@code InventoryMovement.REFERENCE_MANUAL}, {@code REFERENCE_SALE} o
     *                      {@code REFERENCE_ORDER}
     * @param referenceId   id de la venta o pedido (opcional)
     * @param user          usuario que origina el movimiento (opcional)
     * @return movimiento guardado
     * @throws BadRequestException si el stock quedaría negativo
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public InventoryMovement applyMovement(Product lockedProduct, MovementType type, int delta, String reason,
                                           String referenceType, Long referenceId, User user) {
        return applyMovement(lockedProduct, type, delta, reason, referenceType, referenceId, user, null);
    }

    InventoryMovement applyMovement(Product product, MovementType type, int delta, String reason,
                                    String referenceType, Long referenceId, User user, String clientOperationId) {
        if (type == null) {
            throw new BadRequestException("El tipo de movimiento es obligatorio");
        }
        int previousStock = product.getStock();
        long newStock = (long) previousStock + delta;
        if (newStock < 0) {
            throw new BadRequestException("Stock insuficiente para el producto '" + product.getName()
                    + "'. Disponible: " + previousStock + ", solicitado: " + Math.abs((long) delta));
        }
        if (newStock > Integer.MAX_VALUE) {
            throw new BadRequestException("El stock resultante del producto '" + product.getName()
                    + "' excede el máximo permitido");
        }
        product.setStock((int) newStock);
        productRepository.save(product);

        Store store = product.getStore();
        InventoryMovement movement = InventoryMovement.builder()
                .product(product)
                .store(store)
                .type(type)
                .quantity(delta)
                .previousStock(previousStock)
                .newStock((int) newStock)
                .reason(normalizeReason(reason))
                .referenceType(referenceType == null ? InventoryMovement.REFERENCE_MANUAL : referenceType)
                .referenceId(referenceId)
                .clientOperationId(clientOperationId)
                .createdBy(user)
                .build();
        InventoryMovement saved = movementRepository.saveAndFlush(movement);

        if (previousStock > product.getMinStock() && newStock <= product.getMinStock()) {
            eventPublisher.publishEvent(new LowStockEvent(store.getId(), store.getOwner().getId(), product.getId(),
                    product.getName(), (int) newStock, product.getMinStock()));
        }
        return saved;
    }

    private String normalizeReason(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > 255 ? trimmed.substring(0, 255) : trimmed;
    }
}
