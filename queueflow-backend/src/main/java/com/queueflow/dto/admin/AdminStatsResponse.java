package com.queueflow.dto.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminStatsResponse {
    private long totalCustomers;
    private long totalProviders;
    private long totalServiceCentres;
    private long approvedActiveCentres;
    private long pendingApprovalCentres;
    private long totalAppointments;
    private long todayAppointments;
    private long completedAppointments;
}
