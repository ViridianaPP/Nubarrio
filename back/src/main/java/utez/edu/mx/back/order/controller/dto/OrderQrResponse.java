package utez.edu.mx.back.order.controller.dto;

public record OrderQrResponse(
        String qrToken,
        String backupCode
) {
}
