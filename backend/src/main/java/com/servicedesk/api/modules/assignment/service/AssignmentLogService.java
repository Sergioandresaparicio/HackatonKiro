package com.servicedesk.api.modules.assignment.service;

import com.servicedesk.api.modules.assignment.entity.TicketAssignmentLog;
import com.servicedesk.api.modules.assignment.enums.AssignmentType;
import com.servicedesk.api.modules.assignment.repository.TicketAssignmentLogRepository;
import com.servicedesk.api.modules.ticket.entity.Ticket;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssignmentLogService {

    private final TicketAssignmentLogRepository repository;

    public AssignmentLogService(TicketAssignmentLogRepository repository) {
        this.repository = repository;
    }

    /** Solo se registra dentro de la transacción de asignación/transición. */
    @Transactional(propagation = Propagation.MANDATORY)
    public TicketAssignmentLog record(Ticket ticket, String previousTechnician, String newTechnician,
                                      String assignedBy, AssignmentType type, String justification) {
        return repository.save(TicketAssignmentLog.builder()
                .ticket(ticket)
                .previousTechnician(previousTechnician)
                .newTechnician(newTechnician)
                .assignedBy(assignedBy)
                .assignmentType(type)
                .justification(justification)
                .build());
    }
}
