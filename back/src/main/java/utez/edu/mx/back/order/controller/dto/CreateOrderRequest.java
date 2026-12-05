package utez.edu.mx.back.order.controller.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import utez.edu.mx.back.order.model.DeliveryType;
import utez.edu.mx.back.order.model.PaymentMethod;

import java.time.LocalDateTime;
import java.util.List;

public record CreateOrderRequest(
        @NotBlank(message = "El identificador del pedido es obligatorio")
        @Size(max = 64, message = "El identificador del pedido no debe exceder 64 caracteres")
        @Pattern(regexp = "^[A-Za-z0-9_-]*$",
                message = "El identificador del pedido solo puede contener letras, números, guiones y guiones bajos")
        String clientOrderId,

        @NotNull(message = "La tienda es obligatoria")
        Long storeId,

        @NotEmpty(message = "El pedido debe incluir al menos un producto")
        @Size(max = 100, message = "El pedido no puede incluir más de 100 productos")
        List<@Valid @NotNull(message = "El producto del pedido no puede estar vacío") OrderItemRequest> items,

        @NotNull(message = "El método de pago es obligatorio")
        PaymentMethod paymentMethod,

        @NotNull(message = "El tipo de entrega es obligatorio")
        DeliveryType deliveryType,

        @DecimalMin(value = "-90.0", message = "La latitud debe estar entre -90 y 90")
        @DecimalMax(value = "90.0", message = "La latitud debe estar entre -90 y 90")
        Double deliveryLatitude,

        @DecimalMin(value = "-180.0", message = "La longitud debe estar entre -180 y 180")
        @DecimalMax(value = "180.0", message = "La longitud debe estar entre -180 y 180")
        Double deliveryLongitude,

        @Size(max = 255, message = "La dirección de entrega no debe exceder 255 caracteres")
        String deliveryAddress,

        @Size(max = 500, message = "La URL de la foto de referencia no debe exceder 500 caracteres")
        String deliveryReferencePhotoUrl,

        @Size(max = 500, message = "Las indicaciones de entrega no deben exceder 500 caracteres")
        String deliveryNotes,

        @NotBlank(message = "El teléfono de contacto es obligatorio")
        @Pattern(regexp = "^\\d{10}$", message = "El teléfono de contacto debe tener 10 dígitos")
        String contactPhone,

        LocalDateTime clientCreatedAt
) {
}
