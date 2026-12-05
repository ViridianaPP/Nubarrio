package utez.edu.mx.back.notification.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import utez.edu.mx.back.notification.model.PushSubscription;

import java.util.List;
import java.util.Optional;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

    Optional<PushSubscription> findByEndpoint(String endpoint);

    Optional<PushSubscription> findByEndpointAndUserId(String endpoint, Long userId);

    List<PushSubscription> findByUserId(Long userId);
}
