package utez.edu.mx.back.store.controller.dto;

public record StoreOwnerResponse(
        Long id,
        String name,
        String lastName,
        String email,
        String phone,
        boolean active
) {
}
