package utez.edu.mx.back.auth.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.auth.controller.dto.AuthResponse;
import utez.edu.mx.back.auth.controller.dto.LoginRequest;
import utez.edu.mx.back.auth.controller.dto.RegisterRequest;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.security.JwtService;
import utez.edu.mx.back.security.UserPrincipal;
import utez.edu.mx.back.user.controller.dto.UserResponse;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.service.UserMapper;
import utez.edu.mx.back.user.service.UserService;

import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String TOKEN_TYPE = "Bearer";
    private static final Set<Role> SELF_REGISTRATION_ROLES = Set.of(Role.CUSTOMER, Role.SELLER);

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserService userService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (!SELF_REGISTRATION_ROLES.contains(request.role())) {
            throw new BadRequestException("Solo puedes registrarte como cliente o vendedor");
        }
        User user = userService.createAccount(request.name(), request.lastName(), request.email(),
                request.password(), request.phone(), request.role());
        return buildResponse(UserPrincipal.from(user), UserMapper.toResponse(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.email().trim().toLowerCase(Locale.ROOT),
                        request.password()));
        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        return buildResponse(principal, userService.getProfile(principal.getId()));
    }

    private AuthResponse buildResponse(UserPrincipal principal, UserResponse user) {
        return new AuthResponse(jwtService.generateToken(principal), TOKEN_TYPE, jwtService.getExpirationMs(), user);
    }
}
