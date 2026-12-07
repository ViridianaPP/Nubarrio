package utez.edu.mx.back.inventory.model;

public enum MovementType {
    ENTRY,
    EXIT,
    ADJUSTMENT,
    SALE,
    SALE_CANCELLED,
    ORDER_RESERVE,
    ORDER_RELEASE;

    public boolean isManual() {
        return this == ENTRY || this == EXIT || this == ADJUSTMENT;
    }
}
