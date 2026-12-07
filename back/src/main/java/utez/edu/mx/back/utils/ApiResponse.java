package utez.edu.mx.back.utils;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
@AllArgsConstructor
public class ApiResponse<T> {

    private final String message;
    @JsonIgnore
    private final HttpStatus status;
    private final boolean error;
    private final T data;

    @JsonProperty("status")
    public int getStatusCode() {
        return status.value();
    }

    public static <T> ApiResponse<T> ok(T data, String message) {
        return new ApiResponse<>(message, HttpStatus.OK, false, data);
    }

    public static <T> ApiResponse<T> ok(String message) {
        return ok(null, message);
    }

    public static <T> ApiResponse<T> created(T data, String message) {
        return new ApiResponse<>(message, HttpStatus.CREATED, false, data);
    }

    public static <T> ApiResponse<T> error(HttpStatus status, String message) {
        return error(status, message, null);
    }

    public static <T> ApiResponse<T> error(HttpStatus status, String message, T data) {
        return new ApiResponse<>(message, status, true, data);
    }
}
