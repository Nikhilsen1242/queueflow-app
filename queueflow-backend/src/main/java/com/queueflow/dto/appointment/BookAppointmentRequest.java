package com.queueflow.dto.appointment;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class BookAppointmentRequest {

    @NotNull(message = "Time slot ID is required")
    private Long timeSlotId;

    @Size(max = 300, message = "Notes cannot exceed 300 characters")
    private String notes;
}
