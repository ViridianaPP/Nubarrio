package utez.edu.mx.back.user.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.exception.BadRequestException;
import utez.edu.mx.back.exception.ConflictException;
import utez.edu.mx.back.exception.ResourceNotFoundException;
import utez.edu.mx.back.user.controller.dto.ChangePasswordRequest;
import utez.edu.mx.back.user.controller.dto.CreateUserRequest;
import utez.edu.mx.back.user.controller.dto.UpdateProfileRequest;
import utez.edu.mx.back.user.controller.dto.UpdateUserRequest;
import utez.edu.mx.back.user.controller.dto.UserResponse;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.model.User;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.utils.PageResponse;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> findAll(Role role, Boolean active, String search, int page, int size) {
        String searchPattern = isBlank(search) ? null : "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return PageResponse.from(userRepository.search(role, active, searchPattern, pageable), UserMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public UserResponse findById(Long id) {
        return UserMapper.toResponse(getUser(id));
    }

    @Transactional
    public UserResponse create(CreateUserRequest request) {
        User user = createAccount(request.name(), request.lastName(), request.email(), request.password(),
                request.phone(), request.role());
        return UserMapper.toResponse(user);
    }

    @Transactional
    public User createAccount(String name, String lastName, String email, String rawPassword, String phone, Role role) {
        String normalizedEmail = normalizeEmail(email);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("Ya existe una cuenta registrada con ese correo");
        }
        User user = User.builder()
                .name(name.trim())
                .lastName(lastName.trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(rawPassword))
                .phone(normalizePhone(phone))
                .role(role)
                .active(true)
                .build();
        return userRepository.save(user);
    }

    @Transactional
    public UserResponse update(Long id, UpdateUserRequest request, Long currentUserId) {
        User user = getUser(id);
        if (id.equals(currentUserId) && request.role() != user.getRole()) {
            throw new BadRequestException("No puedes cambiar tu propio rol");
        }
        String normalizedEmail = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCaseAndIdNot(normalizedEmail, id)) {
            throw new ConflictException("Ya existe una cuenta registrada con ese correo");
        }
        user.setName(request.name().trim());
        user.setLastName(request.lastName().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(normalizePhone(request.phone()));
        user.setRole(request.role());
        return UserMapper.toResponse(userRepository.saveAndFlush(user));
    }

    @Transactional
    public UserResponse updateStatus(Long id, boolean active, Long currentUserId) {
        if (id.equals(currentUserId)) {
            throw new BadRequestException("No puedes cambiar el estado de tu propia cuenta");
        }
        User user = getUser(id);
        user.setActive(active);
        return UserMapper.toResponse(userRepository.saveAndFlush(user));
    }

    @Transactional
    public void delete(Long id, Long currentUserId) {
        if (id.equals(currentUserId)) {
            throw new BadRequestException("No puedes eliminar tu propia cuenta");
        }
        userRepository.delete(getUser(id));
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long currentUserId) {
        return UserMapper.toResponse(getUser(currentUserId));
    }

    @Transactional
    public UserResponse updateProfile(Long currentUserId, UpdateProfileRequest request) {
        User user = getUser(currentUserId);
        user.setName(request.name().trim());
        user.setLastName(request.lastName().trim());
        user.setPhone(normalizePhone(request.phone()));
        return UserMapper.toResponse(userRepository.saveAndFlush(user));
    }

    @Transactional
    public void changePassword(Long currentUserId, ChangePasswordRequest request) {
        User user = getUser(currentUserId);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new BadRequestException("La contraseña actual es incorrecta");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new BadRequestException("La nueva contraseña debe ser distinta a la actual");
        }
        user.setPassword(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    private User getUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("No se encontró el usuario con id " + id));
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizePhone(String phone) {
        return isBlank(phone) ? null : phone.trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
