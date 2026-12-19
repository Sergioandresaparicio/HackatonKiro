package com.servicedesk.api.modules.technician.mapper;

import com.servicedesk.api.modules.technician.dto.TechnicianAvailabilityResponse;
import com.servicedesk.api.modules.technician.dto.TechnicianResponse;
import com.servicedesk.api.modules.technician.entity.TechnicianProfile;

public final class TechnicianMapper {

    private TechnicianMapper() {
    }

    public static TechnicianResponse toResponse(TechnicianProfile profile) {
        return new TechnicianResponse(profile.getUsername(), profile.getSpecialty(),
                profile.getAvailabilityStatus(), count(profile), profile.getLastAssignedAt());
    }

    public static TechnicianAvailabilityResponse toAvailability(TechnicianProfile profile) {
        return new TechnicianAvailabilityResponse(profile.getUsername(), profile.getSpecialty(), count(profile));
    }

    private static int count(TechnicianProfile profile) {
        return profile.getActiveTicketsCount() == null ? 0 : profile.getActiveTicketsCount();
    }
}
