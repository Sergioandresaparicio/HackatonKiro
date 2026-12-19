package com.servicedesk.api.modules.lifecycle.enums;

import com.servicedesk.api.domain.service.UserRoles;
import com.servicedesk.api.modules.ticket.enums.EnumText;
import java.util.Optional;

public enum TransitionAction {
    ASSIGN(UserRoles.TICKET_ASSIGN),
    REASSIGN(UserRoles.TICKET_ASSIGN),
    START_PROGRESS(UserRoles.TICKET_STATUS_UPDATE),
    RESOLVE(UserRoles.TICKET_STATUS_UPDATE),
    CONFIRM_CLOSE(UserRoles.TICKET_CLOSE);

    private final String grantingPermission;

    TransitionAction(String grantingPermission) {
        this.grantingPermission = grantingPermission;
    }

    /** Permiso granular que sustituye al rol requerido por la regla. */
    public String grantingPermission() {
        return grantingPermission;
    }

    public static Optional<TransitionAction> parse(String value) {
        String normalized = EnumText.normalize(value);
        if (normalized == null) {
            return Optional.empty();
        }
        for (TransitionAction action : values()) {
            if (action.name().equals(normalized)) {
                return Optional.of(action);
            }
        }
        return Optional.empty();
    }
}
