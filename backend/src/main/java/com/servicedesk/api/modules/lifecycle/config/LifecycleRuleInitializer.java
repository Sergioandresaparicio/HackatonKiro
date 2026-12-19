package com.servicedesk.api.modules.lifecycle.config;

import com.servicedesk.api.domain.service.UserRoles;
import com.servicedesk.api.modules.lifecycle.entity.LifecycleRule;
import com.servicedesk.api.modules.lifecycle.enums.TransitionAction;
import com.servicedesk.api.modules.lifecycle.repository.LifecycleRuleRepository;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Siembra idempotente de {@code ticket_lifecycle_rules}. */
@Component
@Order(10)
public class LifecycleRuleInitializer implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(LifecycleRuleInitializer.class);

    private final LifecycleRuleRepository rules;

    public LifecycleRuleInitializer(LifecycleRuleRepository rules) {
        this.rules = rules;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<LifecycleRule> defaults = List.of(
                rule(TicketStatus.OPEN, TicketStatus.ASSIGNED, TransitionAction.ASSIGN, UserRoles.ADMIN, false, false),
                rule(TicketStatus.ASSIGNED, TicketStatus.ASSIGNED, TransitionAction.REASSIGN, UserRoles.ADMIN, false, false),
                rule(TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS, TransitionAction.START_PROGRESS,
                        UserRoles.TECHNICIAN, false, true),
                rule(TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED, TransitionAction.RESOLVE,
                        UserRoles.TECHNICIAN, false, true),
                rule(TicketStatus.RESOLVED, TicketStatus.CLOSED, TransitionAction.CONFIRM_CLOSE,
                        UserRoles.USER, true, false));
        int created = 0;
        for (LifecycleRule rule : defaults) {
            if (!rules.existsByCurrentStatusAndTargetStatusAndAction(
                    rule.getCurrentStatus(), rule.getTargetStatus(), rule.getAction())) {
                rules.save(rule);
                created++;
            }
        }
        LOG.info("Service Desk lifecycle rules ready ({} created)", created);
    }

    private static LifecycleRule rule(TicketStatus from, TicketStatus to, TransitionAction action, String role,
                                      boolean applicant, boolean technician) {
        return LifecycleRule.builder()
                .currentStatus(from)
                .targetStatus(to)
                .action(action)
                .requiredRole(role)
                .mustBeApplicant(applicant)
                .mustBeAssignedTechnician(technician)
                .build();
    }
}
