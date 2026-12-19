package com.servicedesk.api.persistance.crud;

import com.servicedesk.api.persistance.entity.UserPermissionEntity;
import com.servicedesk.api.persistance.entity.UserPermissionId;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserPermissionCrudRepository extends JpaRepository<UserPermissionEntity, UserPermissionId> {

    List<UserPermissionEntity> findAllByUsernameOrderByPermissionAsc(String username);

    @Modifying(flushAutomatically = true)
    @Query("delete from UserPermissionEntity up where up.username = :username")
    int deleteByUsername(@Param("username") String username);
}
