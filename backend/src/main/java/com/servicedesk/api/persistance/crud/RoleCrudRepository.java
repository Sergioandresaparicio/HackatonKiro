package com.servicedesk.api.persistance.crud;

import com.servicedesk.api.persistance.entity.RoleEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoleCrudRepository extends JpaRepository<RoleEntity, String> {

    List<RoleEntity> findAllByOrderByNameAsc();
}
