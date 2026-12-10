package utez.edu.mx.back.sale.service;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ForbiddenException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.inventory.model.InventoryMovement;
import utez.edu.mx.back.inventory.model.MovementType;
import utez.edu.mx.back.inventory.service.InventoryService;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.service.NotificationService;
import utez.edu.mx.back.order.repository.OrderRepository;
import utez.edu.mx.back.product.model.Product;
import utez.edu.mx.back.sale.controller.dto.CancelSaleRequest;
import utez.edu.mx.back.sale.controller.dto.SaleItemRequest;
import utez.edu.mx.back.sale.controller.dto.SaleListResponse;
import utez.edu.mx.back.sale.controller.dto.SaleRequest;
import utez.edu.mx.back.sale.controller.dto.SaleResponse;
import utez.edu.mx.back.sale.controller.dto.SaleSyncRequest;
import utez.edu.mx.back.sale.controller.dto.SaleSyncResult;
import utez.edu.mx.back.sale.controller.dto.SaleSyncStatus;
import utez.edu.mx.back.sale.controller.dto.SalesSummaryResponse;
import utez.edu.mx.back.sale.controller.dto.TopProductResponse;
import utez.edu.mx.back.sale.model.Sale;
import utez.edu.mx.back.sale.model.SaleItem;
import utez.edu.mx.back.sale.model.SalePaymentMethod;
import utez.edu.mx.back.sale.model.SaleSequence;
import utez.edu.mx.back.sale.model.SaleStatus;
import utez.edu.mx.back.sale.repository.SaleRepository;
import utez.edu.mx.back.sale.repository.SaleSequenceRepository;
import utez.edu.mx.back.sale.repository.SaleTotals;
import utez.edu.mx.back.sale.repository.TopProductRow;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.service.StoreService;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.utils.PageResponse;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
public class SaleService {

    static final String REFERENCE_SALE = InventoryMovement.REFERENCE_SALE;
    private static final long CLIENT_CLOCK_TOLERANCE_MINUTES = 5;
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("9999999999.99");
    private static final int CONFLICT_DETAIL_MAX_LENGTH = 2000;
    private static final int TOP_PRODUCTS_LIMIT = 5;

    private final SaleRepository saleRepository;
    private final SaleSequenceRepository saleSequenceRepository;
    private final InventoryService inventoryService;
    private final StoreService storeService;
    private final NotificationService notificationService;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final Validator validator;
    private final TransactionTemplate writeTransaction;
    private final TransactionTemplate readTransaction;

    public SaleService(SaleRepository saleRepository,
                       SaleSequenceRepository saleSequenceRepository,
                       InventoryService inventoryService,
                       StoreService storeService,
                       NotificationService notificationService,
                       UserRepository userRepository,
                       OrderRepository orderRepository,
                       Validator validator,
                       PlatformTransactionManager transactionManager) {
        this.saleRepository = saleRepository;
        this.saleSequenceRepository = saleSequenceRepository;
        this.inventoryService = inventoryService;
        this.storeService = storeService;
        this.notificationService = notificationService;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
        this.validator = validator;
        this.writeTransaction = new TransactionTemplate(transactionManager);
        this.writeTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.readTransaction = new TransactionTemplate(transactionManager);
        this.readTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.readTransaction.setReadOnly(true);
    }

    @Transactional(readOnly = true)
    public PageResponse<SaleListResponse> findSales(Long sellerId, LocalDateTime from, LocalDateTime to,
                                                    SaleStatus status, int page, int size) {
        validateRange(from, to);
        Store store = storeService.getOwnedStore(sellerId);
        return PageResponse.from(saleRepository.search(store.getId(), status, from, to, newestFirst(page, size)),
                SaleMapper::toListResponse);
    }

    @Transactional(readOnly = true)
    public SaleResponse findSale(Long sellerId, Long saleId) {
        Store store = storeService.getOwnedStore(sellerId);
        return SaleMapper.toResponse(saleRepository.findByIdAndStoreId(saleId, store.getId())
                .orElseThrow(() -> saleNotFound(saleId)));
    }

    @Transactional(readOnly = true)
    public PageResponse<SaleListResponse> findConflicts(Long sellerId, int page, int size) {
        Store store = storeService.getOwnedStore(sellerId);
        return PageResponse.from(saleRepository.findByStoreIdAndStockConflictTrue(store.getId(),
                newestFirst(page, size)), SaleMapper::toListResponse);
    }

    /**
     * Resumen de lo vendido en el rango: ventas COMPLETED del punto de venta (por fecha efectiva de venta) más pedidos
     * en línea DELIVERED (por fecha de entrega). Devuelve número de ventas, total vendido, ticket promedio, el desglose
     * por canal y los 5 productos más vendidos por cantidad.
     */
    @Transactional(readOnly = true)
    public SalesSummaryResponse summarize(Long sellerId, LocalDateTime from, LocalDateTime to) {
        validateRange(from, to);
        Store store = storeService.getOwnedStore(sellerId);
        SaleTotals posTotals = saleRepository.summarize(store.getId(), from, to);
        SaleTotals orderTotals = orderRepository.summarizeDelivered(store.getId(), from, to);
        long posCount = countOf(posTotals);
        long orderCount = countOf(orderTotals);
        long count = posCount + orderCount;
        BigDecimal totalSold = amountOf(posTotals).add(amountOf(orderTotals)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal averageTicket = count == 0
                ? BigDecimal.ZERO.setScale(2) : totalSold.divide(BigDecimal.valueOf(count), 2, RoundingMode.HALF_UP);

        Map<Long, TopProductRow> byProduct = new LinkedHashMap<>();
        List<TopProductRow> rows = new ArrayList<>(saleRepository.findTopProducts(store.getId(), from, to,
                Pageable.unpaged()));
        rows.addAll(orderRepository.findDeliveredProducts(store.getId(), from, to));
        for (TopProductRow row : rows) {
            byProduct.merge(row.productId(), row, (a, b) -> new TopProductRow(a.productId(), a.productName(),
                    a.quantity() + b.quantity(), a.total().add(b.total())));
        }
        List<TopProductResponse> topProducts = byProduct.values().stream()
                .sorted(Comparator.comparingLong(TopProductRow::quantity).reversed()
                        .thenComparing(TopProductRow::productId))
                .limit(TOP_PRODUCTS_LIMIT)
                .map(row -> new TopProductResponse(row.productId(), row.productName(), row.quantity(),
                        row.total().setScale(2, RoundingMode.HALF_UP)))
                .toList();
        return new SalesSummaryResponse(from, to, count, posCount, orderCount, totalSold, averageTicket, topProducts);
    }

    private static long countOf(SaleTotals totals) {
        return totals == null ? 0 : totals.salesCount();
    }

    private static BigDecimal amountOf(SaleTotals totals) {
        return totals == null || totals.totalSold() == null ? BigDecimal.ZERO : totals.totalSold();
    }

    /**
     * Cancela una venta COMPLETED de la tienda del vendedor y devuelve al inventario las unidades que realmente se
     * descontaron (movimientos SALE_CANCELLED).
     */
    @Transactional
    public SaleResponse cancelSale(Long sellerId, Long saleId, CancelSaleRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        Sale sale = saleRepository.lockByIdAndStoreId(saleId, store.getId())
                .orElseThrow(() -> saleNotFound(saleId));
        if (sale.getStatus() == SaleStatus.CANCELLED) {
            throw new ConflictException("La venta ya fue cancelada");
        }
        if (sale.getStatus() != SaleStatus.COMPLETED) {
            throw new ConflictException("Solo se pueden cancelar ventas completadas");
        }
        String reason = request.reason().trim();
        User user = userRepository.getReferenceById(sellerId);

        Map<Long, Integer> restock = new LinkedHashMap<>();
        for (SaleItem item : sale.getItems()) {
            if (item.getStockDeducted() > 0) {
                restock.merge(item.getProduct().getId(), item.getStockDeducted(), Integer::sum);
            }
        }
        String movementReason = truncate("Cancelación de venta #" + sale.getSaleNumber() + ": " + reason, 255);
        for (Product product : inventoryService.lockProducts(store.getId(), restock.keySet())) {
            inventoryService.applyMovement(product, MovementType.SALE_CANCELLED, restock.get(product.getId()),
                    movementReason, REFERENCE_SALE, sale.getId(), user);
        }

        sale.setStatus(SaleStatus.CANCELLED);
        sale.setCancelReason(reason);
        sale.setCancelledAt(LocalDateTime.now(ZoneOffset.UTC));
        sale.setCancelledBy(user);
        return SaleMapper.toResponse(saleRepository.saveAndFlush(sale));
    }

    /**
     * Registra una venta en su propia transacción. Si el clientSaleId ya fue registrado en la tienda devuelve la
     * venta existente con resultado DUPLICATE.
     */
    public SaleSyncResult registerSale(Long sellerId, SaleRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        return executeRegistration(store.getId(), sellerId, request);
    }

    /**
     * Procesa un lote de ventas capturadas sin conexión. Cada venta se registra en su propia transacción: un rechazo
     * no afecta a las demás.
     */
    public List<SaleSyncResult> syncSales(Long sellerId, SaleSyncRequest request) {
        Store store = storeService.getOwnedActiveStore(sellerId);
        List<SaleSyncResult> results = new ArrayList<>(request.sales().size());
        for (SaleRequest sale : request.sales()) {
            results.add(syncSale(store.getId(), sellerId, sale));
        }
        return results;
    }

    private SaleSyncResult syncSale(Long storeId, Long sellerId, SaleRequest request) {
        String clientSaleId = request == null ? null : normalizeClientSaleId(request.clientSaleId());
        try {
            if (request == null) {
                throw new BadRequestException("La venta está vacía");
            }
            Set<ConstraintViolation<SaleRequest>> violations = validator.validate(request);
            if (!violations.isEmpty()) {
                throw new BadRequestException(violations.stream()
                        .map(ConstraintViolation::getMessage)
                        .sorted(Comparator.naturalOrder())
                        .findFirst()
                        .orElse("La venta tiene datos inválidos"));
            }
            return executeRegistration(storeId, sellerId, request);
        } catch (BadRequestException | ResourceNotFoundException | ConflictException | ForbiddenException ex) {
            return new SaleSyncResult(clientSaleId, SaleSyncStatus.REJECTED, ex.getMessage(), null);
        } catch (RuntimeException ex) {
            log.error("Unexpected error syncing sale {}", clientSaleId, ex);
            return new SaleSyncResult(clientSaleId, SaleSyncStatus.REJECTED,
                    "Ocurrió un error interno al procesar la venta", null);
        }
    }

    private SaleSyncResult executeRegistration(Long storeId, Long sellerId, SaleRequest request) {
        String clientSaleId = normalizeClientSaleId(request.clientSaleId());
        ensureSequence(storeId);
        try {
            return writeTransaction.execute(status -> applyRegistration(storeId, sellerId, request, clientSaleId));
        } catch (DataIntegrityViolationException ex) {
            // Otra petición registró el mismo clientSaleId en paralelo: se responde como duplicado.
            Optional<SaleSyncResult> duplicate = readTransaction.execute(status -> findDuplicate(storeId, clientSaleId));
            if (duplicate == null || duplicate.isEmpty()) {
                throw ex;
            }
            return duplicate.get();
        }
    }

    private SaleSyncResult applyRegistration(Long storeId, Long sellerId, SaleRequest request, String clientSaleId) {
        Optional<SaleSyncResult> duplicate = findDuplicate(storeId, clientSaleId);
        if (duplicate.isPresent()) {
            return duplicate.get();
        }
        boolean offline = Boolean.TRUE.equals(request.offline());
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        validateClientCreatedAt(request.clientCreatedAt(), offline, now);

        // Agrupa los renglones: en línea por producto; offline por producto y precio cobrado en el dispositivo.
        Map<String, SaleLine> lines = new LinkedHashMap<>();
        Map<Long, Integer> requestedByProduct = new LinkedHashMap<>();
        for (SaleItemRequest item : request.items()) {
            if (offline && item.unitPrice() == null) {
                throw new BadRequestException("El precio unitario es obligatorio en las ventas sin conexión");
            }
            BigDecimal devicePrice = offline ? item.unitPrice().setScale(2, RoundingMode.HALF_UP) : null;
            String key = item.productId() + "|" + (devicePrice == null ? "" : devicePrice.toPlainString());
            lines.computeIfAbsent(key, k -> new SaleLine(item.productId(), devicePrice)).quantity += item.quantity();
            requestedByProduct.merge(item.productId(), item.quantity(), Integer::sum);
        }

        Map<Long, Product> products = inventoryService.lockProducts(storeId, requestedByProduct.keySet()).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        List<String> observations = new ArrayList<>();
        if (offline) {
            for (Long productId : requestedByProduct.keySet()) {
                Product product = products.get(productId);
                if (product.isDeleted()) {
                    observations.add("'" + product.getName() + "' estaba eliminado del catálogo al sincronizar");
                } else if (!product.isActive()) {
                    observations.add("'" + product.getName() + "' estaba inactivo al sincronizar");
                }
            }
        } else {
            validateOnlineAvailability(requestedByProduct, products);
        }

        // Precios, subtotales y total (siempre calculados por el servidor).
        BigDecimal total = BigDecimal.ZERO;
        for (SaleLine line : lines.values()) {
            Product product = products.get(line.productId);
            line.unitPrice = offline ? line.devicePrice : product.getPrice().setScale(2, RoundingMode.HALF_UP);
            line.subtotal = line.unitPrice.multiply(BigDecimal.valueOf(line.quantity)).setScale(2, RoundingMode.HALF_UP);
            total = total.add(line.subtotal);
        }
        if (total.compareTo(MAX_AMOUNT) > 0) {
            throw new BadRequestException("El total de la venta excede el máximo permitido");
        }
        BigDecimal amountReceived = request.amountReceived().setScale(2, RoundingMode.HALF_UP);
        if (amountReceived.compareTo(total) < 0) {
            throw new BadRequestException("El monto recibido ($" + amountReceived.toPlainString()
                    + ") es menor al total de la venta ($" + total.toPlainString() + ")");
        }

        // Unidades a descontar: en línea todo lo solicitado (ya validado); offline solo lo disponible.
        List<String> shortages = new ArrayList<>();
        Map<Long, Integer> deductions = new LinkedHashMap<>();
        for (Map.Entry<Long, Integer> entry : requestedByProduct.entrySet()) {
            Product product = products.get(entry.getKey());
            int requested = entry.getValue();
            int deducted = Math.min(requested, Math.max(product.getStock(), 0));
            if (deducted < requested) {
                shortages.add("'" + product.getName() + "': vendidos " + requested + ", disponibles "
                        + product.getStock());
            }
            deductions.put(product.getId(), deducted);
        }
        Map<Long, Integer> pendingDeductions = new LinkedHashMap<>(deductions);
        for (SaleLine line : lines.values()) {
            int available = pendingDeductions.get(line.productId);
            line.stockDeducted = Math.min(available, line.quantity);
            pendingDeductions.put(line.productId, available - line.stockDeducted);
        }

        boolean stockConflict = !shortages.isEmpty();
        List<String> details = new ArrayList<>(shortages);
        details.addAll(observations);
        String conflictDetail = details.isEmpty() ? null : truncate(String.join("; ", details),
                CONFLICT_DETAIL_MAX_LENGTH);

        SaleSequence sequence = saleSequenceRepository.lockByStoreId(storeId)
                .orElseThrow(() -> new IllegalStateException("Sale sequence not found for store " + storeId));
        long saleNumber = sequence.getLastNumber() + 1;
        sequence.setLastNumber(saleNumber);

        User seller = userRepository.getReferenceById(sellerId);
        SalePaymentMethod paymentMethod = request.paymentMethod() == null
                ? SalePaymentMethod.CASH : request.paymentMethod();
        Sale sale = Sale.builder()
                .clientSaleId(clientSaleId)
                .store(products.values().iterator().next().getStore())
                .saleNumber(saleNumber)
                .seller(seller)
                .total(total)
                .paymentMethod(paymentMethod)
                .amountReceived(amountReceived)
                .change(amountReceived.subtract(total))
                .status(SaleStatus.COMPLETED)
                .offline(offline)
                .clientCreatedAt(request.clientCreatedAt())
                .soldAt(offline ? request.clientCreatedAt() : now)
                .stockConflict(stockConflict)
                .conflictDetail(conflictDetail)
                .build();
        for (SaleLine line : lines.values()) {
            Product product = products.get(line.productId);
            sale.addItem(SaleItem.builder()
                    .product(product)
                    .productName(product.getName())
                    .barcode(product.getBarcode())
                    .unitPrice(line.unitPrice)
                    .quantity(line.quantity)
                    .subtotal(line.subtotal)
                    .stockDeducted(line.stockDeducted)
                    .build());
        }
        saleSequenceRepository.save(sequence);
        Sale saved = saleRepository.saveAndFlush(sale);

        String reason = "Venta #" + saleNumber;
        for (Map.Entry<Long, Integer> entry : deductions.entrySet()) {
            if (entry.getValue() > 0) {
                inventoryService.applyMovement(products.get(entry.getKey()), MovementType.SALE, -entry.getValue(),
                        reason, REFERENCE_SALE, saved.getId(), seller);
            }
        }

        if (stockConflict) {
            notificationService.notify(sellerId, NotificationType.SYNC_CONFLICT,
                    "Conflicto de existencias en la venta #" + saleNumber,
                    "La venta sin conexión #" + saleNumber + " se registró, pero no había existencias suficientes. "
                            + "Se descontó solo lo disponible. " + String.join("; ", shortages),
                    REFERENCE_SALE, saved.getId());
            log.info("Sale {} of store {} synced with stock conflict: {}", saved.getId(), storeId, shortages);
        }

        return new SaleSyncResult(clientSaleId, SaleSyncStatus.APPLIED,
                stockConflict ? "Venta registrada con conflicto de existencias" : "Venta registrada correctamente",
                SaleMapper.toResponse(saved));
    }

    private void validateOnlineAvailability(Map<Long, Integer> requestedByProduct, Map<Long, Product> products) {
        List<String> shortages = new ArrayList<>();
        for (Map.Entry<Long, Integer> entry : requestedByProduct.entrySet()) {
            Product product = products.get(entry.getKey());
            if (product.isDeleted()) {
                throw new ResourceNotFoundException("No se encontró el producto con id " + product.getId());
            }
            if (!product.isActive()) {
                throw new ConflictException("El producto '" + product.getName() + "' no está disponible para la venta");
            }
            if (product.getStock() < entry.getValue()) {
                shortages.add("'" + product.getName() + "' (disponible: " + product.getStock() + ", solicitado: "
                        + entry.getValue() + ")");
            }
        }
        if (!shortages.isEmpty()) {
            throw new ConflictException("Stock insuficiente para " + String.join("; ", shortages));
        }
    }

    private void validateRange(LocalDateTime from, LocalDateTime to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BadRequestException("La fecha inicial no puede ser posterior a la fecha final");
        }
    }

    private PageRequest newestFirst(int page, int size) {
        return PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "soldAt").and(Sort.by(Sort.Direction.DESC, "id")));
    }

    private ResourceNotFoundException saleNotFound(Long saleId) {
        return new ResourceNotFoundException("No se encontró la venta con id " + saleId);
    }

    private void validateClientCreatedAt(LocalDateTime clientCreatedAt, boolean offline, LocalDateTime now) {
        if (clientCreatedAt == null) {
            if (offline) {
                throw new BadRequestException("La fecha de la venta es obligatoria en las ventas sin conexión");
            }
            return;
        }
        if (clientCreatedAt.isAfter(now.plusMinutes(CLIENT_CLOCK_TOLERANCE_MINUTES))) {
            throw new BadRequestException("La fecha de la venta no puede estar en el futuro");
        }
    }

    /**
     * Crea el contador de folios de la tienda si aún no existe, en una transacción independiente. Si otra petición
     * lo crea en paralelo se ignora la violación de unicidad.
     */
    private void ensureSequence(Long storeId) {
        try {
            writeTransaction.executeWithoutResult(status -> {
                if (!saleSequenceRepository.existsById(storeId)) {
                    saleSequenceRepository.saveAndFlush(SaleSequence.builder().storeId(storeId).lastNumber(0).build());
                }
            });
        } catch (DataIntegrityViolationException ex) {
            log.debug("Sale sequence for store {} was created concurrently", storeId);
        }
    }

    private Optional<SaleSyncResult> findDuplicate(Long storeId, String clientSaleId) {
        return saleRepository.findByClientSaleId(clientSaleId)
                .map(existing -> {
                    if (!Objects.equals(existing.getStore().getId(), storeId)) {
                        throw new ConflictException("El identificador de la venta ya fue utilizado");
                    }
                    return new SaleSyncResult(clientSaleId, SaleSyncStatus.DUPLICATE,
                            "La venta ya había sido registrada", SaleMapper.toResponse(existing));
                });
    }

    private String normalizeClientSaleId(String value) {
        return value == null || value.isBlank() ? null : value.trim().toLowerCase(Locale.ROOT);
    }

    private String truncate(String value, int maxLength) {
        return value.length() > maxLength ? value.substring(0, maxLength) : value;
    }

    private static final class SaleLine {
        private final Long productId;
        private final BigDecimal devicePrice;
        private int quantity;
        private BigDecimal unitPrice;
        private BigDecimal subtotal;
        private int stockDeducted;

        private SaleLine(Long productId, BigDecimal devicePrice) {
            this.productId = productId;
            this.devicePrice = devicePrice;
        }
    }
}
