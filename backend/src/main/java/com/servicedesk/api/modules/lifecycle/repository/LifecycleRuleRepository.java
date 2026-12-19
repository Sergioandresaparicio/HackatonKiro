package com.servicedesk.api.modules.lifecycle.repository;

import com.servicedesk.api.modules.lifecycle.entity.LifecycleRule;
import com.servicedesk.api.modules.lifecycle.enums.TransitionAction;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LifecycleRuleRepository extends JpaRepository<LifecycleRule, Long> {

    Optional<LifecycleRule> findFirstByCurrentStatusAndAction(TicketStatus currentStatus, TransitionAction action);

    boolean existsByCurrentStatusAndTargetStatusAndAction(TicketStatus currentStatus, TicketStatus targetStatus,
                                                          TransitionAction action);
}
