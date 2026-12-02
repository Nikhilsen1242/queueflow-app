package com.queueflow.dto.appointment;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QueueOverviewResponse {
    private Long serviceCentreId;
    private String serviceCentreName;
    private String category;
    private LocalDate queueDate;
    private Integer avgServiceMinutes;
    private Integer currentlyServingToken;
    private Long currentlyServingAppointmentId;
    private Integer nextWaitingToken;
    private int waitingCount;
    private int completedCount;
    private int totalActiveCount;
    private List<Integer> waitingTokens;
    private LocalDateTime updatedAt;
}
