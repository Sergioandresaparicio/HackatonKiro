package com.servicedesk.api.modules.technician.repository;

import com.servicedesk.api.modules.technician.entity.TechnicianProfile;
import com.servicedesk.api.modules.technician.enums.TechnicianAvailabilityStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TechnicianProfileRepository extends JpaRepository<TechnicianProfile, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from TechnicianProfile t where t.username = :username")
    Optional<TechnicianProfile> findForUpdate(@Param("username") String username);

    List<TechnicianProfile> findAllByOrderByUsernameAsc();

    List<TechnicianProfile> findAllByAvailabilityStatusOrderByActiveTicketsCountAscUsernameAsc(
            TechnicianAvailabilityStatus status);
}
