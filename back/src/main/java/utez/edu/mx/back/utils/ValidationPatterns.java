package utez.edu.mx.back.utils;

public final class ValidationPatterns {

    public static final String PASSWORD = "^(?=.*[A-Za-z])(?=.*\\d).{8,64}$";
    public static final String PASSWORD_MESSAGE =
            "La contraseña debe tener entre 8 y 64 caracteres e incluir al menos una letra y un número";

    public static final String PHONE = "^(\\d{10})?$";
    public static final String PHONE_MESSAGE = "El teléfono debe tener 10 dígitos";

    public static final String BARCODE = "^[A-Za-z0-9-]*$";
    public static final String BARCODE_MESSAGE = "El código de barras solo puede contener letras, números y guiones";

    private ValidationPatterns() {
    }
}
