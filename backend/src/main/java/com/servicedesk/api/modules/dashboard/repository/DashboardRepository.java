package com.servicedesk.api.modules.dashboard.repository;

import com.servicedesk.api.modules.dashboard.entity.TicketStatusCount;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

public interface DashboardRepository extends Repository<Ticket, Long> {

    @Query("select new com.servicedesk.api.modules.dashboard.entity.TicketStatusCount(t.status, count(t)) "
            + "from Ticket t group by t.status")
    List<TicketStatusCount> countAllByStatus();

    @Query("select new com.servicedesk.api.modules.dashboard.entity.TicketStatusCount(t.status, count(t)) "
            + "from Ticket t where t.technician.username = :username group by t.status")
    List<TicketStatusCount> countAssignedByStatus(@Param("username") String username);

    @Query("select new com.servicedesk.api.modules.dashboard.entity.TicketStatusCount(t.status, count(t)) "
            + "from Ticket t where t.applicant.username = :username group by t.status")
    List<TicketStatusCount> countOwnByStatus(@Param("username") String username);
}
