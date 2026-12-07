package utez.edu.mx.back.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.repository.UserRepository;
import utez.edu.mx.back.user.service.UserService;

@Slf4j
@Component
@RequiredArgsConstructor
public class SuperAdminSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final UserService userService;

    @Value("${app.superadmin.email}")
    private String email;

    @Value("${app.superadmin.password}")
    private String password;

    @Value("${app.superadmin.name}")
    private String fullName;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return;
        }
        String[] parts = fullName.trim().split("\s+", 2);
        String name = parts[0];
        String lastName = parts.length > 1 ? parts[1] : "Nubarrio";
        userService.createAccount(name, lastName, email, password, null, Role.SUPERADMIN);
        log.info("Superadmin created with email {}", email);
    }
}
