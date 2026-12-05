package utez.edu.mx.back.store.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ForbiddenException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.notification.model.NotificationType;
import utez.edu.mx.back.notification.service.NotificationService;
import utez.edu.mx.back.store.controller.dto.AdminStoreResponse;
import utez.edu.mx.back.store.controller.dto.PublicStoreResponse;
import utez.edu.mx.back.store.controller.dto.StoreRequest;
import utez.edu.mx.back.store.controller.dto.StoreResponse;
import utez.edu.mx.back.store.controller.dto.UpdateStoreStatusRequest;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.store.model.StoreStatus;
import utez.edu.mx.back.store.repository.StoreRepository;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.utils.PageResponse;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class StoreService {

    private final StoreRepository storeRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    @Transactional
    public StoreResponse createMyStore(Long sellerId, StoreRequest request) {
        if (storeRepository.existsByOwnerId(sellerId)) {
            throw new ConflictException("Ya tienes una tienda registrada");
        }
        User owner = userRepository.findById(sellerId)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró el usuario con id " + sellerId));
        Store store = Store.builder()
                .owner(owner)
                .status(StoreStatus.ACTIVE)
                .build();
        applyRequest(store, request);
        return StoreMapper.toResponse(storeRepository.saveAndFlush(store));
    }

    @Transactional(readOnly = true)
    public StoreResponse getMyStore(Long sellerId) {
        return StoreMapper.toResponse(getOwnedStore(sellerId));
    }

    @Transactional
    public StoreResponse updateMyStore(Long sellerId, StoreRequest request) {
        Store store = getOwnedActiveStore(sellerId);
        applyRequest(store, request);
        return StoreMapper.toResponse(storeRepository.saveAndFlush(store));
    }

    @Transactional(readOnly = true)
    public PageResponse<PublicStoreResponse> findPublic(String search, int page, int size) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "name"));
        return PageResponse.from(storeRepository.searchActive(toSearchPattern(search), pageable),
                StoreMapper::toPublicResponse);
    }

    @Transactional(readOnly = true)
    public PublicStoreResponse findPublicById(Long id) {
        Store store = storeRepository.findByIdAndStatus(id, StoreStatus.ACTIVE)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró la tienda con id " + id));
        return StoreMapper.toPublicResponse(store);
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminStoreResponse> findAll(StoreStatus status, String search, int page, int size) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return PageResponse.from(storeRepository.search(status, toSearchPattern(search), pageable),
                StoreMapper::toAdminResponse);
    }

    @Transactional(readOnly = true)
    public AdminStoreResponse findById(Long id) {
        return StoreMapper.toAdminResponse(getStoreWithOwner(id));
    }

    @Transactional
    public AdminStoreResponse updateStatus(Long id, UpdateStoreStatusRequest request) {
        Store store = getStoreWithOwner(id);
        if (request.status() == StoreStatus.SUSPENDED) {
            if (isBlank(request.reason())) {
                throw new BadRequestException("El motivo es obligatorio para suspender una tienda");
            }
            store.setSuspensionReason(request.reason().trim());
        } else {
            store.setSuspensionReason(null);
        }
        StoreStatus previousStatus = store.getStatus();
        store.setStatus(request.status());
        Store saved = storeRepository.saveAndFlush(store);
        if (previousStatus != saved.getStatus()) {
            notifyStatusChange(saved);
        }
        return StoreMapper.toAdminResponse(saved);
    }

    private void notifyStatusChange(Store store) {
        boolean suspended = store.getStatus() == StoreStatus.SUSPENDED;
        String title = suspended ? "Tu tienda fue suspendida" : "Tu tienda fue reactivada";
        String message = suspended
                ? "Motivo: " + store.getSuspensionReason()
                : "Tu tienda " + store.getName() + " vuelve a estar disponible para los clientes";
        notificationService.notify(store.getOwner().getId(), NotificationType.STORE_STATUS_CHANGED,
                title, message, "STORE", store.getId());
    }

    @Transactional(readOnly = true)
    public Store getOwnedStore(Long sellerId) {
        return storeRepository.findByOwnerId(sellerId)
                .orElseThrow(() -> new ResourceNotFoundException("No tienes una tienda registrada"));
    }

    @Transactional(readOnly = true)
    public Store getOwnedActiveStore(Long sellerId) {
        Store store = getOwnedStore(sellerId);
        if (store.getStatus() == StoreStatus.SUSPENDED) {
            throw new ForbiddenException("Tu tienda está suspendida");
        }
        return store;
    }

    @Transactional(readOnly = true)
    public Store getAvailableStore(Long storeId) {
        Store store = storeRepository.findById(storeId)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró la tienda con id " + storeId));
        if (store.getStatus() == StoreStatus.SUSPENDED) {
            throw new ConflictException("La tienda no está disponible por el momento");
        }
        return store;
    }

    private Store getStoreWithOwner(Long id) {
        return storeRepository.findWithOwnerById(id)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró la tienda con id " + id));
    }

    private void applyRequest(Store store, StoreRequest request) {
        if ((request.latitude() == null) != (request.longitude() == null)) {
            throw new BadRequestException("Debes indicar la latitud y la longitud juntas");
        }
        if (!request.pickupEnabled() && !request.deliveryEnabled()) {
            throw new BadRequestException("La tienda debe permitir al menos recoger en tienda o entrega a domicilio");
        }
        store.setName(request.name().trim());
        store.setDescription(trimToNull(request.description()));
        store.setPhone(trimToNull(request.phone()));
        store.setAddress(request.address().trim());
        store.setLatitude(request.latitude());
        store.setLongitude(request.longitude());
        store.setLogoUrl(trimToNull(request.logoUrl()));
        store.setOpeningHours(trimToNull(request.openingHours()));
        store.setPickupEnabled(request.pickupEnabled());
        store.setDeliveryEnabled(request.deliveryEnabled());
        store.setDeliveryFee(request.deliveryFee());
    }

    private String toSearchPattern(String search) {
        return isBlank(search) ? null : "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
    }

    private String trimToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
