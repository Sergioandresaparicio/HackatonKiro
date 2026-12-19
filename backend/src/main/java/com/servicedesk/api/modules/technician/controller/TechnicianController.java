package com.servicedesk.api.modules.technician.controller;

import com.servicedesk.api.modules.technician.dto.TechnicianAvailabilityResponse;
import com.servicedesk.api.modules.technician.dto.TechnicianProfileUpdateRequest;
import com.servicedesk.api.modules.technician.dto.TechnicianResponse;
import com.servicedesk.api.modules.technician.service.TechnicianProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({"/api/technicians", "/api/users/technicians"})
@Tag(name = "Técnicos", description = "Perfiles, disponibilidad y carga de técnicos")
public class TechnicianController {

    private final TechnicianProfileService service;

    public TechnicianController(TechnicianProfileService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Lista todos los técnicos con su carga activa")
    public List<TechnicianResponse> list() {
        return service.list();
    }

    @GetMapping("/available")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Técnicos AVAILABLE ordenados por menor carga")
    public List<TechnicianAvailabilityResponse> available() {
        return service.available();
    }

    @PatchMapping("/{username}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Actualiza disponibilidad y especialidad de un técnico")
    public TechnicianResponse update(@PathVariable String username,
                                     @Valid @RequestBody TechnicianProfileUpdateRequest request) {
        return service.update(username, request);
    }
}
