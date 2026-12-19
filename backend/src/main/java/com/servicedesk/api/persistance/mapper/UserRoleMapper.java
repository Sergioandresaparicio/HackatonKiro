package com.servicedesk.api.persistance.mapper;

import com.servicedesk.api.domain.dto.UserRoleDto;
import com.servicedesk.api.persistance.entity.UserRoleEntity;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface UserRoleMapper {

    UserRoleDto toDto(UserRoleEntity entity);

    @Mapping(target = "grantedDate", ignore = true)
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "roleEntity", ignore = true)
    UserRoleEntity toEntity(UserRoleDto dto);

    /** Expone el rol único también como lista {@code roles} para compatibilidad de clientes. */
    default List<String> toRoles(String role) {
        return role == null ? List.of() : List.of(role);
    }
}
