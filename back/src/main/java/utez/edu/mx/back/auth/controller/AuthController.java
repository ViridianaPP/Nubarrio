package utez.edu.mx.back.auth.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.auth.controller.dto.AuthResponse;
import utez.edu.mx.back.auth.controller.dto.LoginRequest;
import utez.edu.mx.back.auth.controller.dto.RegisterRequest;
import utez.edu.mx.back.auth.service.AuthService;
import utez.edu.mx.back.utils.ApiResponse;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ApiResponse<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ApiResponse.created(authService.register(request), "Cuenta creada correctamente");
    }

    @PostMapping("/login")
    public ApiResponse<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.ok(authService.login(request), "Inicio de sesión exitoso");
    }
}
