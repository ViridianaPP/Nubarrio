package utez.edu.mx.back.user.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.user.controller.dto.ChangePasswordRequest;
import utez.edu.mx.back.user.controller.dto.CreateUserRequest;
import utez.edu.mx.back.user.controller.dto.UpdateProfileRequest;
import utez.edu.mx.back.user.controller.dto.UpdateUserRequest;
import utez.edu.mx.back.user.controller.dto.UpdateUserStatusRequest;
import utez.edu.mx.back.user.controller.dto.UserResponse;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.service.UserService;
import utez.edu.mx.back.utils.ApiResponse;
import utez.edu.mx.back.utils.PageResponse;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<PageResponse<UserResponse>> findAll(
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "La página no puede ser negativa") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "El tamaño mínimo de página es 1")
            @Max(value = 100, message = "El tamaño máximo de página es 100") int size) {
        return ApiResponse.ok(userService.findAll(role, active, search, page, size), "Usuarios obtenidos correctamente");
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<UserResponse> findById(@PathVariable Long id) {
        return ApiResponse.ok(userService.findById(id), "Usuario obtenido correctamente");
    }

    @PostMapping
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<UserResponse> create(@Valid @RequestBody CreateUserRequest request) {
        return ApiResponse.created(userService.create(request), "Usuario creado correctamente");
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<UserResponse> update(@PathVariable Long id,
                                            @Valid @RequestBody UpdateUserRequest request,
                                            @AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(userService.update(id, request, principal.getId()), "Usuario actualizado correctamente");
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<UserResponse> updateStatus(@PathVariable Long id,
                                                  @Valid @RequestBody UpdateUserStatusRequest request,
                                                  @AuthenticationPrincipal UserPrincipal principal) {
        UserResponse user = userService.updateStatus(id, request.active(), principal.getId());
        String message = user.active() ? "Usuario activado correctamente" : "Usuario suspendido correctamente";
        return ApiResponse.ok(user, message);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('SUPERADMIN')")
    public ApiResponse<Void> delete(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        userService.delete(id, principal.getId());
        return ApiResponse.ok("Usuario eliminado correctamente");
    }

    @GetMapping("/me")
    public ApiResponse<UserResponse> getProfile(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(userService.getProfile(principal.getId()), "Perfil obtenido correctamente");
    }

    @PutMapping("/me")
    public ApiResponse<UserResponse> updateProfile(@AuthenticationPrincipal UserPrincipal principal,
                                                   @Valid @RequestBody UpdateProfileRequest request) {
        return ApiResponse.ok(userService.updateProfile(principal.getId(), request), "Perfil actualizado correctamente");
    }

    @PatchMapping("/me/password")
    public ApiResponse<Void> changePassword(@AuthenticationPrincipal UserPrincipal principal,
                                            @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(principal.getId(), request);
        return ApiResponse.ok("Contraseña actualizada correctamente");
    }
}
