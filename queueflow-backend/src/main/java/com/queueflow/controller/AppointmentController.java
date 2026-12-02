package com.queueflow.controller;

import com.queueflow.dto.appointment.AppointmentResponse;
import com.queueflow.dto.appointment.BookAppointmentRequest;
import com.queueflow.security.UserPrincipal;
import com.queueflow.service.AppointmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/appointments")
@PreAuthorize("hasRole('CUSTOMER')")
@RequiredArgsConstructor
@Tag(name = "Customer Appointments", description = "Book appointments, track tokens, view history, and cancel bookings")
public class AppointmentController {

    private final AppointmentService appointmentService;

    @PostMapping
    @Operation(summary = "Book an available time slot and receive a unique Token Number")
    public ResponseEntity<AppointmentResponse> bookAppointment(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody BookAppointmentRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appointmentService.bookAppointment(principal.getId(), request));
    }

    @GetMapping("/my")
    @Operation(summary = "List all appointments for the logged-in customer")
    public ResponseEntity<List<AppointmentResponse>> getMyAppointments(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(appointmentService.getCustomerAppointments(principal.getId()));
    }

    @GetMapping("/{appointmentId}")
    @Operation(summary = "Get details for a specific customer appointment")
    public ResponseEntity<AppointmentResponse> getAppointmentById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long appointmentId
    ) {
        return ResponseEntity.ok(appointmentService.getCustomerAppointmentById(principal.getId(), appointmentId));
    }

    @PatchMapping("/{appointmentId}/cancel")
    @Operation(summary = "Cancel an upcoming BOOKED appointment")
    public ResponseEntity<AppointmentResponse> cancelAppointment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long appointmentId
    ) {
        return ResponseEntity.ok(appointmentService.cancelCustomerAppointment(principal.getId(), appointmentId));
    }
}
