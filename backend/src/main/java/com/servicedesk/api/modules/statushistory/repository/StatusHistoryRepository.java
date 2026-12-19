package com.servicedesk.api.modules.statushistory.repository;

import com.servicedesk.api.modules.statushistory.entity.StatusHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StatusHistoryRepository extends JpaRepository<StatusHistory, Long> {

    List<StatusHistory> findByTicketIdOrderByChangedAtAscIdAsc(Long ticketId);
}
