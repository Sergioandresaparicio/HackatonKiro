package com.servicedesk.api.persistance.crud;

import com.servicedesk.api.persistance.entity.UserRoleEntity;
import com.servicedesk.api.persistance.entity.UserRoleId;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRoleCrudRepository extends JpaRepository<UserRoleEntity, UserRoleId> {

    Optional<UserRoleEntity> findByUsername(String username);

    List<UserRoleEntity> findAllByRole(String role);

    boolean existsByRole(String role);

    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("delete from UserRoleEntity ur where ur.username = :username")
    int deleteByUsername(@Param("username") String username);
}
