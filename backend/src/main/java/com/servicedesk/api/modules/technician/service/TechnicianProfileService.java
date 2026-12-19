package com.servicedesk.api.modules.technician.service;

import com.servicedesk.api.domain.repository.UserDomainRepository;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.domain.service.UserRoles;
import com.servicedesk.api.modules.technician.dto.TechnicianAvailabilityResponse;
import com.servicedesk.api.modules.technician.dto.TechnicianProfileUpdateRequest;
import com.servicedesk.api.modules.technician.dto.TechnicianResponse;
import com.servicedesk.api.modules.technician.entity.TechnicianProfile;
import com.servicedesk.api.modules.technician.enums.TechnicianAvailabilityStatus;
import com.servicedesk.api.modules.technician.mapper.TechnicianMapper;
import com.servicedesk.api.modules.technician.repository.TechnicianProfileRepository;
import com.servicedesk.api.persistance.entity.UserEntity;
import jakarta.persistence.EntityManager;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TechnicianProfileService {

    private final TechnicianProfileRepository profiles;
    private final UserDomainRepository users;
    private final EntityManager entityManager;

    public TechnicianProfileService(TechnicianProfileRepository profiles, UserDomainRepository users,
                                    EntityManager entityManager) {
        this.profiles = profiles;
        this.users = users;
        this.entityManager = entityManager;
    }

    /** Crea el perfil técnico si no existe (idempotente, transaccional). */
    @Transactional
    public TechnicianProfile ensureProfile(String username) {
        return profiles.findById(username).orElseGet(() -> {
            TechnicianProfile profile = TechnicianProfile.builder()
                    .user(entityManager.getReference(UserEntity.class, username))
                    .availabilityStatus(TechnicianAvailabilityStatus.AVAILABLE)
                    .build();
            entityManager.persist(profile);
            return profile;
        });
    }

    /** Elimina el perfil técnico si existe, dentro de la transacción del caso de uso. */
    @Transactional
    public void deleteProfile(String username) {
        profiles.findById(username).ifPresent(profile -> {
            profiles.delete(profile);
            profiles.flush();
        });
    }

    /** Suma una asignación activa y registra la fecha de última asignación. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void incrementLoad(String username) {
        ensureProfile(username);
        TechnicianProfile profile = profiles.findForUpdate(username)
                .orElseThrow(() -> ApiErrors.notFound("Perfil técnico no encontrado"));
        profile.setActiveTicketsCount(current(profile) + 1);
        profile.setLastAssignedAt(LocalDateTime.now());
    }

    /** Resta una asignación activa sin bajar de cero. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void decrementLoad(String username) {
        if (username == null) {
            return;
        }
        profiles.findForUpdate(username)
                .ifPresent(profile -> profile.setActiveTicketsCount(Math.max(0, current(profile) - 1)));
    }

    @Transactional(readOnly = true)
    public List<TechnicianResponse> list() {
        return profiles.findAllByOrderByUsernameAsc().stream()
                .filter(this::isTechnician)
                .map(TechnicianMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TechnicianAvailabilityResponse> available() {
        return profiles.findAllByAvailabilityStatusOrderByActiveTicketsCountAscUsernameAsc(
                        TechnicianAvailabilityStatus.AVAILABLE).stream()
                .filter(this::isTechnician)
                .map(TechnicianMapper::toAvailability)
                .toList();
    }

    @Transactional
    public TechnicianResponse update(String username, TechnicianProfileUpdateRequest request) {
        if (!users.exists(username) || !UserRoles.TECHNICIAN.equals(users.findRole(username).orElse(null))) {
            throw ApiErrors.notFound("Técnico no encontrado");
        }
        TechnicianProfile profile = ensureProfile(username);
        if (request.availabilityStatus() != null) {
            profile.setAvailabilityStatus(request.availabilityStatus());
        }
        if (request.specialty() != null) {
            String specialty = request.specialty().trim();
            profile.setSpecialty(specialty.isEmpty() ? null : specialty);
        }
        profiles.saveAndFlush(profile);
        return TechnicianMapper.toResponse(profile);
    }

    private boolean isTechnician(TechnicianProfile profile) {
        return UserRoles.TECHNICIAN.equals(users.findRole(profile.getUsername()).orElse(null));
    }

    private static int current(TechnicianProfile profile) {
        return profile.getActiveTicketsCount() == null ? 0 : profile.getActiveTicketsCount();
    }
}
