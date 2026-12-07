package utez.edu.mx.back.inventory.service;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ForbiddenException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.inventory.controller.dto.InventoryMovementResponse;
import utez.edu.mx.back.inventory.controller.dto.MovementRequest;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncRequest;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncResult;
import utez.edu.mx.back.inventory.controller.dto.MovementSyncStatus;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.repository.InventoryMovementRepository;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.product.repository.ProductRepository;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.service.StoreService;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.utils.PageResponse;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;

@Slf4j
@Service
public class InventoryService {

    private static final String DEFAULT_ENTRY_REASON = "Entrada manual";
    private static final String DEFAULT_EXIT_REASON = "Salida manual";
    private static final String DEFAULT_ADJUSTMENT_REASON = "Ajuste por conteo físico";

    private final InventoryMovementRepository movementRepository;
    private final ProductRepository productRepository;
    private final StoreService storeService;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final Validator validator;
    private final TransactionTemplate operationTransaction;
    private final TransactionTemplate readTransaction;

    public InventoryService(InventoryMovementRepository movementRepository,
                            ProductRepository productRepository,
                            StoreService storeService,
                            UserRepository userRepository,
                            ApplicationEventPublisher eventPublisher,
                            Validator validator,
                            PlatformTransactionManager transactionManager) {
        this.movementRepository = movementRepository;
        this.productRepository = productRepository;
        this.storeService = storeService;
        this.userRepository = userRepository;
        this.eventPublisher = eventPublisher;
        this.validator = validator;
        this.operationTransaction = new TransactionTemplate(transactionManager);
        this.operationTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.readTransaction = new TransactionTemplate(transactionManager);
        this.readTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.readTransaction.setReadOnly(true);
    }

    @Transactional(readOnly = true)
    public PageResponse<InventoryMovementResponse> findMovements(Long sellerId, Long productId, MovementType type,
                                                                 LocalDateTime from, LocalDateTime to,
                                                                 int page, int size) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BadRequestException("La fecha inicial no puede ser posterior a la fecha final");
        }
        Store store = storeService.getOwnedStore(sellerId);
        PageRequest pageable = PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        return PageResponse.from(movementRepository.search(store.getId(), productId, type, from, to, pageable),
                InventoryMapper::toResponse);
    }

    /**
     * Registra un movimiento manual (ENTRY, EXIT o ADJUSTMENT) en su propia transacción. Si el clientOperationId
     * ya fue registrado en la tienda devuelve el movimiento existente con resultado DUPLICATE.
     */
    public MovementSyncResult createManualMovement(Long sellerId, MovementRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        return executeManualMovement(store.getId(), sellerId, request);
    }

    /**
     * Procesa un lote de movimientos manuales capturados offline. Cada operación se aplica en su propia
     * transacción: un rechazo no afecta a las demás.
     */
    public List<MovementSyncResult> syncManualMovements(Long sellerId, MovementSyncRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        List<MovementSyncResult> results = new ArrayList<>(request.operations().size());
        for (MovementRequest operation : request.operations()) {
            results.add(syncOperation(store.getId(), sellerId, operation));
        }
        return results;
    }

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
            log.info("Low stock for product {} of store {}: {} (min {})", product.getId(), store.getId(), newStock,
                    product.getMinStock());
            eventPublisher.publishEvent(new LowStockEvent(store.getId(), store.getOwner().getId(), product.getId(),
                    product.getName(), (int) newStock, product.getMinStock()));
        }
        return saved;
    }

    private MovementSyncResult syncOperation(Long storeId, Long sellerId, MovementRequest operation) {
        String clientOperationId = operation == null ? null : trimToNull(operation.clientOperationId());
        try {
            if (operation == null) {
                throw new BadRequestException("La operación está vacía");
            }
            Set<ConstraintViolation<MovementRequest>> violations = validator.validate(operation);
            if (!violations.isEmpty()) {
                throw new BadRequestException(violations.stream()
                        .map(ConstraintViolation::getMessage)
                        .sorted(Comparator.naturalOrder())
                        .findFirst()
                        .orElse("La operación tiene datos inválidos"));
            }
            if (clientOperationId == null) {
                throw new BadRequestException("El identificador de la operación es obligatorio para sincronizar");
            }
            return executeManualMovement(storeId, sellerId, operation);
        } catch (BadRequestException | ResourceNotFoundException | ConflictException | ForbiddenException ex) {
            return new MovementSyncResult(clientOperationId, MovementSyncStatus.REJECTED, ex.getMessage(), null);
        } catch (RuntimeException ex) {
            log.error("Unexpected error syncing inventory operation {}", clientOperationId, ex);
            return new MovementSyncResult(clientOperationId, MovementSyncStatus.REJECTED,
                    "Ocurrió un error interno al procesar la operación", null);
        }
    }

    private MovementSyncResult executeManualMovement(Long storeId, Long sellerId, MovementRequest request) {
        String clientOperationId = trimToNull(request.clientOperationId());
        try {
            return operationTransaction.execute(status -> applyManualMovement(storeId, sellerId, request,
                    clientOperationId));
        } catch (DataIntegrityViolationException ex) {
            // Otra petición registró el mismo clientOperationId en paralelo: se responde como duplicado.
            if (clientOperationId == null) {
                throw ex;
            }
            return readTransaction.execute(status -> findDuplicate(storeId, clientOperationId))
                    .orElseThrow(() -> ex);
        }
    }

    private MovementSyncResult applyManualMovement(Long storeId, Long sellerId, MovementRequest request,
                                                   String clientOperationId) {
        if (clientOperationId != null) {
            Optional<MovementSyncResult> duplicate = findDuplicate(storeId, clientOperationId);
            if (duplicate.isPresent()) {
                return duplicate.get();
            }
        }
        if (!request.type().isManual()) {
            throw new BadRequestException("Solo se permiten movimientos manuales de tipo ENTRY, EXIT o ADJUSTMENT");
        }
        int quantity = request.quantity();
        if (request.type() != MovementType.ADJUSTMENT && quantity <= 0) {
            throw new BadRequestException("La cantidad debe ser mayor a 0");
        }
        Product product = lockProducts(storeId, List.of(request.productId())).getFirst();
        if (product.isDeleted()) {
            throw new ResourceNotFoundException("No se encontró el producto con id " + request.productId());
        }
        int delta;
        String defaultReason;
        switch (request.type()) {
            case ENTRY -> {
                delta = quantity;
                defaultReason = DEFAULT_ENTRY_REASON;
            }
            case EXIT -> {
                delta = -quantity;
                defaultReason = DEFAULT_EXIT_REASON;
            }
            default -> {
                delta = quantity - product.getStock();
                defaultReason = DEFAULT_ADJUSTMENT_REASON;
            }
        }
        String reason = trimToNull(request.reason());
        InventoryMovement movement = applyMovement(product, request.type(), delta,
                reason == null ? defaultReason : reason, InventoryMovement.REFERENCE_MANUAL, null,
                userRepository.getReferenceById(sellerId), clientOperationId);
        return new MovementSyncResult(clientOperationId, MovementSyncStatus.APPLIED,
                "Movimiento registrado correctamente", InventoryMapper.toResponse(movement));
    }

    private Optional<MovementSyncResult> findDuplicate(Long storeId, String clientOperationId) {
        return movementRepository.findByClientOperationId(clientOperationId)
                .map(existing -> {
                    if (!existing.getStore().getId().equals(storeId)) {
                        throw new ConflictException("El identificador de la operación ya fue utilizado");
                    }
                    return new MovementSyncResult(clientOperationId, MovementSyncStatus.DUPLICATE,
                            "La operación ya había sido registrada", InventoryMapper.toResponse(existing));
                });
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private String normalizeReason(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > 255 ? trimmed.substring(0, 255) : trimmed;
    }
}
