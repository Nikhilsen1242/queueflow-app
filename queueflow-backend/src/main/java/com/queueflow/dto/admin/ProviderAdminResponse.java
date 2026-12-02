package com.queueflow.dto.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProviderAdminResponse {
    private Long serviceCentreId;
    private Long ownerId;
    private String ownerName;
    private String ownerEmail;
    private String ownerPhone;
    private boolean ownerActive;
    private String centreName;
    private String category;
    private String city;
    private String address;
    private Integer avgServiceMinutes;
    private LocalTime openTime;
    private LocalTime closeTime;
    private boolean approved;
    private boolean active;
    private LocalDateTime createdAt;
}
