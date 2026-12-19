package com.servicedesk.api.persistance.mapper;

import com.servicedesk.api.domain.dto.UserDto;
import com.servicedesk.api.persistance.entity.UserEntity;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring", uses = UserRoleMapper.class)
public interface UserMapper {

    @Mapping(target = "username", source = "entity.username")
    @Mapping(target = "email", source = "entity.email")
    @Mapping(target = "password", ignore = true)
    @Mapping(target = "locked", source = "entity.locked")
    @Mapping(target = "disabled", source = "entity.disabled")
    @Mapping(target = "mustChangePassword", source = "entity.mustChangePassword")
    @Mapping(target = "role", source = "role")
    @Mapping(target = "roles", source = "role")
    @Mapping(target = "additionalPermissions", source = "additionalPermissions")
    UserDto toDto(UserEntity entity, String role, List<String> additionalPermissions);

    /** Solo identidad; contraseña y banderas se fijan explícitamente en el repositorio. */
    @Mapping(target = "password", ignore = true)
    @Mapping(target = "locked", ignore = true)
    @Mapping(target = "disabled", ignore = true)
    @Mapping(target = "mustChangePassword", ignore = true)
    UserEntity toEntity(UserDto dto);
}
