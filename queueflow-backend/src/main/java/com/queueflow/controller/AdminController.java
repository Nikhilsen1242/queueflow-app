package com.queueflow.controller;

import com.queueflow.dto.admin.AdminStatsResponse;
import com.queueflow.dto.admin.ProviderAdminResponse;
import com.queueflow.dto.admin.UserAdminResponse;
import com.queueflow.dto.appointment.AppointmentResponse;
import com.queueflow.security.UserPrincipal;
import com.queueflow.service.AdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Dashboard", description = "Approve/deactivate providers and inspect platform statistics")
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/stats")
    @Operation(summary = "Get platform-wide statistics")
    public ResponseEntity<AdminStatsResponse> getStats() {
        return ResponseEntity.ok(adminService.getPlatformStats());
    }

    @GetMapping("/providers")
    @Operation(summary = "List all registered service centres and providers")
    public ResponseEntity<List<ProviderAdminResponse>> getProviders() {
        return ResponseEntity.ok(adminService.getAllProviderCentres());
    }

    @PatchMapping("/providers/{centreId}/approve")
    @Operation(summary = "Approve or revoke approval for a service centre")
    public ResponseEntity<ProviderAdminResponse> approveProvider(
            @PathVariable Long centreId,
            @RequestParam(defaultValue = "true") boolean approved
    ) {
        return ResponseEntity.ok(adminService.updateApprovalStatus(centreId, approved));
    }

    @PatchMapping("/providers/{centreId}/active")
    @Operation(summary = "Activate or deactivate a service centre")
    public ResponseEntity<ProviderAdminResponse> toggleActive(
            @PathVariable Long centreId,
            @RequestParam boolean active
    ) {
        return ResponseEntity.ok(adminService.updateActiveStatus(centreId, active));
    }

    @GetMapping("/users")
    @Operation(summary = "List all CUSTOMER and PROVIDER accounts (including soft-deleted)")
    public ResponseEntity<List<UserAdminResponse>> getUsers() {
        return ResponseEntity.ok(adminService.getAllUsers());
    }

    @PatchMapping("/users/{userId}/active")
    @Operation(summary = "Soft delete (active=false) or restore (active=true) a user account")
    public ResponseEntity<UserAdminResponse> toggleUserActive(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long userId,
            @RequestParam boolean active
    ) {
        return ResponseEntity.ok(adminService.updateUserActiveStatus(userId, active, principal.getId()));
    }

    @GetMapping("/appointments")
    @Operation(summary = "List all platform appointments")
    public ResponseEntity<List<AppointmentResponse>> getAppointments() {
        return ResponseEntity.ok(adminService.getAllAppointments());
    }
}
