package com.queueflow.controller;

import com.queueflow.dto.admin.AdminStatsResponse;
import com.queueflow.dto.admin.ProviderAdminResponse;
import com.queueflow.service.AdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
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
}
