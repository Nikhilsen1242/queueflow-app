package com.queueflow.dto.appointment;

import com.queueflow.entity.Appointment.AppointmentStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AppointmentResponse {
    private Long id;
    private Long customerId;
    private String customerName;
    private String customerPhone;
    private Long serviceCentreId;
    private String serviceCentreName;
    private String serviceCentreCategory;
    private String serviceCentreAddress;
    private Long timeSlotId;
    private LocalDate appointmentDate;
    private LocalTime slotStartTime;
    private LocalTime slotEndTime;
    private Integer tokenNumber;
    private AppointmentStatus status;
    private String notes;
    private Integer avgServiceMinutes;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
