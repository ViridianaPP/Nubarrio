package utez.edu.mx.back.store.controller.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import utez.edu.mx.back.utils.ValidationPatterns;

import java.math.BigDecimal;

public record StoreRequest(
        @NotBlank(message = "El nombre de la tienda es obligatorio")
        @Size(max = 120, message = "El nombre de la tienda no debe exceder 120 caracteres")
        String name,

        @Size(max = 500, message = "La descripción no debe exceder 500 caracteres")
        String description,

        @Pattern(regexp = ValidationPatterns.PHONE, message = ValidationPatterns.PHONE_MESSAGE)
        String phone,

        @NotBlank(message = "La dirección es obligatoria")
        @Size(max = 255, message = "La dirección no debe exceder 255 caracteres")
        String address,

        @DecimalMin(value = "-90.0", message = "La latitud debe estar entre -90 y 90")
        @DecimalMax(value = "90.0", message = "La latitud debe estar entre -90 y 90")
        Double latitude,

        @DecimalMin(value = "-180.0", message = "La longitud debe estar entre -180 y 180")
        @DecimalMax(value = "180.0", message = "La longitud debe estar entre -180 y 180")
        Double longitude,

        @Size(max = 500, message = "La URL del logo no debe exceder 500 caracteres")
        String logoUrl,

        @Size(max = 255, message = "El horario no debe exceder 255 caracteres")
        String openingHours,

        @NotNull(message = "Indica si la tienda permite recoger en tienda")
        Boolean pickupEnabled,

        @NotNull(message = "Indica si la tienda ofrece entrega a domicilio")
        Boolean deliveryEnabled,

        @NotNull(message = "El costo de envío es obligatorio")
        @DecimalMin(value = "0.00", message = "El costo de envío no puede ser negativo")
        @Digits(integer = 10, fraction = 2, message = "El costo de envío debe tener máximo 10 enteros y 2 decimales")
        BigDecimal deliveryFee
) {
}
