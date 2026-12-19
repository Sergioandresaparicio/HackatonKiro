package com.servicedesk.api.modules.dashboard.service;

import com.servicedesk.api.domain.dto.AuthenticatedUser;
import com.servicedesk.api.domain.service.ApiErrors;
import com.servicedesk.api.domain.service.UserRoles;
import com.servicedesk.api.modules.dashboard.dto.DashboardMetricsResponse;
import com.servicedesk.api.modules.dashboard.enums.DashboardScope;
import com.servicedesk.api.modules.dashboard.mapper.DashboardMapper;
import com.servicedesk.api.modules.dashboard.model.DashboardCounters;
import com.servicedesk.api.modules.dashboard.repository.DashboardRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {

    private final DashboardRepository repository;

    public DashboardService(DashboardRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public DashboardMetricsResponse metrics(AuthenticatedUser user) {
        DashboardScope scope = scopeOf(user);
        DashboardCounters counters = DashboardCounters.of(switch (scope) {
            case GLOBAL -> repository.countAllByStatus();
            case ASSIGNED -> repository.countAssignedByStatus(user.username());
            case OWN -> repository.countOwnByStatus(user.username());
        });
        return DashboardMapper.toResponse(counters, scope);
    }

    static DashboardScope scopeOf(AuthenticatedUser user) {
        if (user.isAdmin() || user.hasAuthority(UserRoles.REPORT_READ)) {
            return DashboardScope.GLOBAL;
        }
        if (user.hasRole(UserRoles.TECHNICIAN) || user.hasAuthority(UserRoles.TICKET_READ_ASSIGNED)) {
            return DashboardScope.ASSIGNED;
        }
        if (user.hasRole(UserRoles.USER) || user.hasAuthority(UserRoles.TICKET_READ_OWN)) {
            return DashboardScope.OWN;
        }
        throw ApiErrors.forbidden("No tienes permisos para consultar métricas");
    }
}
