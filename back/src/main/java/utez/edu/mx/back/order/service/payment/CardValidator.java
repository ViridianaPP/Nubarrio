package utez.edu.mx.back.order.service.payment;

import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.order.controller.dto.PaymentRequest;

import java.time.YearMonth;
import java.time.ZoneOffset;

/**
 * Valida el formato de la tarjeta antes de enviarla a la pasarela. Los mensajes de error nunca incluyen los datos de
 * la tarjeta.
 */
public final class CardValidator {

    private CardValidator() {
    }

    public static CardDetails validate(PaymentRequest request) {
        String number = request.cardNumber().replaceAll("[\\s-]", "");
        if (!number.matches("\\d{13,19}") || !passesLuhn(number)) {
            throw new BadRequestException("El número de tarjeta no es válido");
        }
        YearMonth expiration = YearMonth.of(request.expYear(), request.expMonth());
        if (expiration.isBefore(YearMonth.now(ZoneOffset.UTC))) {
            throw new BadRequestException("La tarjeta está vencida");
        }
        String cvv = request.cvv().trim();
        if (!cvv.matches("\\d{3,4}")) {
            throw new BadRequestException("El código de seguridad debe tener 3 o 4 dígitos");
        }
        return new CardDetails(number, request.expMonth(), request.expYear(), cvv, request.holderName().trim());
    }

    static boolean passesLuhn(String digits) {
        int sum = 0;
        boolean doubleDigit = false;
        for (int i = digits.length() - 1; i >= 0; i--) {
            int digit = digits.charAt(i) - '0';
            if (doubleDigit) {
                digit *= 2;
                if (digit > 9) {
                    digit -= 9;
                }
            }
            sum += digit;
            doubleDigit = !doubleDigit;
        }
        return sum % 10 == 0;
    }
}
