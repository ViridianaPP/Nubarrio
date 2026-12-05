package utez.edu.mx.back.order.controller.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Datos de la tarjeta para el pago en línea. El formato del número y del CVV se valida en el servicio para que su
 * valor no aparezca en los errores de validación. Nunca se guardan: solo se conservan los últimos 4 dígitos.
 */
public record PaymentRequest(
        @NotBlank(message = "El número de tarjeta es obligatorio")
        String cardNumber,

        @NotNull(message = "El mes de expiración es obligatorio")
        @Min(value = 1, message = "El mes de expiración debe estar entre 1 y 12")
        @Max(value = 12, message = "El mes de expiración debe estar entre 1 y 12")
        Integer expMonth,

        @NotNull(message = "El año de expiración es obligatorio")
        @Min(value = 2000, message = "El año de expiración debe tener 4 dígitos")
        @Max(value = 2100, message = "El año de expiración debe tener 4 dígitos")
        Integer expYear,

        @NotBlank(message = "El código de seguridad es obligatorio")
        String cvv,

        @NotBlank(message = "El nombre del titular es obligatorio")
        @Size(max = 100, message = "El nombre del titular no debe exceder 100 caracteres")
        String holderName
) {

    @Override
    public String toString() {
        return "PaymentRequest[cardNumber=****, expMonth=" + expMonth + ", expYear=" + expYear
                + ", cvv=***, holderName=" + holderName + "]";
    }
}
