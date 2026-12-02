package com.queueflow.dto.centre;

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
public class ServiceCentreResponse {
    private Long id;
    private Long ownerId;
    private String ownerName;
    private String name;
    private String category;
    private String description;
    private String address;
    private String city;
    private String contactPhone;
    private Integer avgServiceMinutes;
    private LocalTime openTime;
    private LocalTime closeTime;
    private boolean approved;
    private boolean active;
    private LocalDateTime createdAt;
}
