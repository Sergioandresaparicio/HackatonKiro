package com.servicedesk.api.modules.assignment.repository;

import com.servicedesk.api.modules.assignment.entity.TicketAssignmentLog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketAssignmentLogRepository extends JpaRepository<TicketAssignmentLog, Long> {

    List<TicketAssignmentLog> findByTicketIdOrderByAssignedAtAscIdAsc(Long ticketId);
}
