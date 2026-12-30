package com.queueflow.controller;

import com.queueflow.dto.appointment.AppointmentResponse;
import com.queueflow.dto.appointment.CheckInRequest;
import com.queueflow.dto.appointment.QueueOverviewResponse;
import com.queueflow.dto.centre.GenerateSlotsRequest;
import com.queueflow.dto.centre.ServiceCentreRequest;
import com.queueflow.dto.centre.ServiceCentreResponse;
import com.queueflow.dto.centre.TimeSlotResponse;
import com.queueflow.entity.Appointment.AppointmentStatus;
import com.queueflow.security.UserPrincipal;
import com.queueflow.service.AppointmentService;
import com.queueflow.service.ServiceCentreService;
import com.queueflow.service.TimeSlotService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/provider")
@PreAuthorize("hasRole('PROVIDER')")
@RequiredArgsConstructor
@Tag(name = "Provider Dashboard", description = "Manage service centre profile, slots, and live token queue")
public class ProviderController {

    private final ServiceCentreService serviceCentreService;
    private final TimeSlotService timeSlotService;
    private final AppointmentService appointmentService;

    @GetMapping("/centre")
    @Operation(summary = "Get the logged-in provider's service centre profile")
    public ResponseEntity<ServiceCentreResponse> getMyCentre(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(serviceCentreService.getProviderCentre(principal.getId()));
    }

    @PutMapping("/centre")
    @Operation(summary = "Create or update the logged-in provider's service centre profile")
    public ResponseEntity<ServiceCentreResponse> upsertMyCentre(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ServiceCentreRequest request
    ) {
        return ResponseEntity.ok(serviceCentreService.upsertProviderCentre(principal.getId(), request));
    }

    @PostMapping("/slots/generate")
    @Operation(summary = "Auto-generate daily time slots based on working hours and duration")
    public ResponseEntity<List<TimeSlotResponse>> generateSlots(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody GenerateSlotsRequest request
    ) {
        return ResponseEntity.ok(timeSlotService.generateDailySlots(principal.getId(), request));
    }

    @GetMapping("/slots")
    @Operation(summary = "List time slots for the provider's service centre")
    public ResponseEntity<List<TimeSlotResponse>> getMySlots(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(timeSlotService.getProviderSlots(principal.getId(), date));
    }

    @PatchMapping("/slots/{slotId}/toggle-block")
    @Operation(summary = "Block or unblock an unbooked time slot")
    public ResponseEntity<TimeSlotResponse> toggleSlotBlock(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long slotId
    ) {
        return ResponseEntity.ok(timeSlotService.toggleSlotBlock(principal.getId(), slotId));
    }

    @GetMapping("/queue")
    @Operation(summary = "View today's (or specific date's) token queue for the provider's centre")
    public ResponseEntity<List<AppointmentResponse>> getQueue(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(appointmentService.getProviderQueue(principal.getId(), date));
    }

    @PostMapping("/queue/next")
    @Operation(summary = "Complete current serving token (if any) and call the next waiting token")
    public ResponseEntity<QueueOverviewResponse> callNextToken(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(appointmentService.callNextToken(principal.getId(), date));
    }

    @PostMapping("/queue/check-in")
    @Operation(summary = "Verify a customer's QR code or token number and mark the appointment as SERVING")
    public ResponseEntity<AppointmentResponse> checkInToken(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CheckInRequest request,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(appointmentService.checkInAppointment(principal.getId(), request.getCode(), date));
    }

    @PatchMapping("/appointments/{appointmentId}/complete")
    @Operation(summary = "Mark an appointment as COMPLETED")
    public ResponseEntity<AppointmentResponse> markCompleted(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long appointmentId
    ) {
        return ResponseEntity.ok(appointmentService.markCompleted(principal.getId(), appointmentId));
    }

    @PatchMapping("/appointments/{appointmentId}/no-show")
    @Operation(summary = "Mark an appointment as NO_SHOW")
    public ResponseEntity<AppointmentResponse> markNoShow(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long appointmentId
    ) {
        return ResponseEntity.ok(
                appointmentService.markNoShowOrCancel(principal.getId(), appointmentId, AppointmentStatus.NO_SHOW)
        );
    }

    @PatchMapping("/appointments/{appointmentId}/cancel")
    @Operation(summary = "Cancel an appointment from the provider side")
    public ResponseEntity<AppointmentResponse> cancelByProvider(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long appointmentId
    ) {
        return ResponseEntity.ok(
                appointmentService.markNoShowOrCancel(principal.getId(), appointmentId, AppointmentStatus.CANCELLED)
        );
    }
}
