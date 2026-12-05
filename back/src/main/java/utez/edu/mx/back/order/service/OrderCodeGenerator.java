package utez.edu.mx.back.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import utez.edu.mx.back.order.model.Order;
import utez.edu.mx.back.order.repository.OrderRepository;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.Locale;

/**
 * Genera el token del código QR y el código de respaldo que el cliente presenta al recibir su pedido.
 */
@Component
@RequiredArgsConstructor
public class OrderCodeGenerator {

    /** Sin caracteres ambiguos al dictarlos o leerlos: no incluye 0, O, 1, I ni L. */
    private static final char[] BACKUP_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789".toCharArray();
    private static final int BACKUP_CODE_LENGTH = 8;
    private static final int QR_TOKEN_BYTES = 32;
    private static final int MAX_ATTEMPTS = 10;

    private final SecureRandom random = new SecureRandom();
    private final OrderRepository orderRepository;

    /** Asigna QR y código de respaldo si el pedido aún no los tiene. */
    public void assignCodes(Order order) {
        if (order.getQrToken() == null) {
            order.setQrToken(newQrToken());
        }
        if (order.getBackupCode() == null) {
            order.setBackupCode(newBackupCode());
        }
    }

    /** Normaliza el código de respaldo capturado: mayúsculas y sin espacios ni guiones. */
    public static String normalizeBackupCode(String code) {
        return code == null ? null : code.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
    }

    private String newQrToken() {
        byte[] bytes = new byte[QR_TOKEN_BYTES];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String newBackupCode() {
        for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            char[] code = new char[BACKUP_CODE_LENGTH];
            for (int i = 0; i < code.length; i++) {
                code[i] = BACKUP_CODE_ALPHABET[random.nextInt(BACKUP_CODE_ALPHABET.length)];
            }
            String candidate = new String(code);
            if (!orderRepository.existsByBackupCode(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Could not generate a unique backup code");
    }
}
