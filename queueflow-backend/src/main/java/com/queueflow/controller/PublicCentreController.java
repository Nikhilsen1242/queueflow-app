package com.queueflow.controller;

import com.queueflow.dto.appointment.QueueOverviewResponse;
import com.queueflow.dto.centre.ServiceCentreResponse;
import com.queueflow.dto.centre.TimeSlotResponse;
import com.queueflow.service.AppointmentService;
import com.queueflow.service.ServiceCentreService;
import com.queueflow.service.TimeSlotService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/centres")
@RequiredArgsConstructor
@Tag(name = "Public Service Centres", description = "Browse clinics & service centres, view slots, and view live queue status")
public class PublicCentreController {

    private final ServiceCentreService serviceCentreService;
    private final TimeSlotService timeSlotService;
    private final AppointmentService appointmentService;

    @GetMapping
    @Operation(summary = "Browse and filter approved active clinics & service centres")
    public ResponseEntity<List<ServiceCentreResponse>> listCentres(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(serviceCentreService.searchPublicCentres(category, search));
    }

    @GetMapping("/categories")
    @Operation(summary = "List available service centre categories")
    public ResponseEntity<List<String>> listCategories() {
        return ResponseEntity.ok(serviceCentreService.getPublicCategories());
    }

    @GetMapping("/{centreId}")
    @Operation(summary = "Get public details of a service centre")
    public ResponseEntity<ServiceCentreResponse> getCentre(@PathVariable Long centreId) {
        return ResponseEntity.ok(serviceCentreService.getPublicCentreById(centreId));
    }

    @GetMapping("/{centreId}/slots")
    @Operation(summary = "Get time slots for a service centre on a specific date")
    public ResponseEntity<List<TimeSlotResponse>> getCentreSlots(
            @PathVariable Long centreId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(timeSlotService.getPublicSlotsForCentre(centreId, date));
    }

    @GetMapping("/{centreId}/queue")
    @Operation(summary = "Get live queue overview for a service centre")
    public ResponseEntity<QueueOverviewResponse> getCentreQueue(
            @PathVariable Long centreId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(appointmentService.getLiveQueueOverview(centreId, date));
    }
}
