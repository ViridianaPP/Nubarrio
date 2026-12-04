package utez.edu.mx.back.store.service;

import utez.edu.mx.back.store.controller.dto.AdminStoreResponse;
import utez.edu.mx.back.store.controller.dto.PublicStoreResponse;
import utez.edu.mx.back.store.controller.dto.StoreOwnerResponse;
import utez.edu.mx.back.store.controller.dto.StoreResponse;
import utez.edu.mx.back.store.model.Store;
import utez.edu.mx.back.user.model.User;

public final class StoreMapper {

    private StoreMapper() {
    }

    public static StoreResponse toResponse(Store store) {
        return new StoreResponse(
                store.getId(),
                store.getName(),
                store.getDescription(),
                store.getPhone(),
                store.getAddress(),
                store.getLatitude(),
                store.getLongitude(),
                store.getLogoUrl(),
                store.getOpeningHours(),
                store.getStatus(),
                store.getSuspensionReason(),
                store.isPickupEnabled(),
                store.isDeliveryEnabled(),
                store.getDeliveryFee(),
                store.getCreatedAt(),
                store.getUpdatedAt()
        );
    }

    public static PublicStoreResponse toPublicResponse(Store store) {
        return new PublicStoreResponse(
                store.getId(),
                store.getName(),
                store.getDescription(),
                store.getPhone(),
                store.getAddress(),
                store.getLatitude(),
                store.getLongitude(),
                store.getLogoUrl(),
                store.getOpeningHours(),
                store.isPickupEnabled(),
                store.isDeliveryEnabled(),
                store.getDeliveryFee()
        );
    }

    public static AdminStoreResponse toAdminResponse(Store store) {
        return new AdminStoreResponse(
                store.getId(),
                store.getName(),
                store.getDescription(),
                store.getPhone(),
                store.getAddress(),
                store.getLatitude(),
                store.getLongitude(),
                store.getLogoUrl(),
                store.getOpeningHours(),
                store.getStatus(),
                store.getSuspensionReason(),
                store.isPickupEnabled(),
                store.isDeliveryEnabled(),
                store.getDeliveryFee(),
                toOwnerResponse(store.getOwner()),
                store.getCreatedAt(),
                store.getUpdatedAt()
        );
    }

    private static StoreOwnerResponse toOwnerResponse(User owner) {
        return new StoreOwnerResponse(
                owner.getId(),
                owner.getName(),
                owner.getLastName(),
                owner.getEmail(),
                owner.getPhone(),
                owner.isActive()
        );
    }
}
