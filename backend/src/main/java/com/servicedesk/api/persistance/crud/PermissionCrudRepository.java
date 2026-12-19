package com.servicedesk.api.persistance.crud;

import com.servicedesk.api.persistance.entity.PermissionEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PermissionCrudRepository extends JpaRepository<PermissionEntity, String> {

    List<PermissionEntity> findAllByOrderByNameAsc();
}
