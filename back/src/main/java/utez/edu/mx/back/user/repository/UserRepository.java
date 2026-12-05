package utez.edu.mx.back.user.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utez.edu.mx.back.user.model.Role;
import utez.edu.mx.back.user.model.User;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    @Query("""
            SELECT u FROM User u
            WHERE (:role IS NULL OR u.role = :role)
              AND (:active IS NULL OR u.active = :active)
              AND (:search IS NULL
                   OR LOWER(CONCAT(u.name, ' ', u.lastName)) LIKE :search
                   OR LOWER(u.email) LIKE :search)
            """)
    Page<User> search(@Param("role") Role role,
                      @Param("active") Boolean active,
                      @Param("search") String search,
                      Pageable pageable);
}
