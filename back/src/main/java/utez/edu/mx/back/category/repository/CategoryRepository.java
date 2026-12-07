package utez.edu.mx.back.category.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utez.edu.mx.back.category.model.Category;

import java.util.List;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);

    List<Category> findByActiveTrueOrderByNameAsc();

    @Query("""
            SELECT c FROM Category c
            WHERE (:active IS NULL OR c.active = :active)
              AND (:search IS NULL
                   OR LOWER(c.name) LIKE :search
                   OR LOWER(c.description) LIKE :search)
            """)
    Page<Category> search(@Param("active") Boolean active,
                          @Param("search") String search,
                          Pageable pageable);
}
