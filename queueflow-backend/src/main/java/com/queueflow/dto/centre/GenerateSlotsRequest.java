package com.queueflow.dto.centre;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class GenerateSlotsRequest {

    @NotNull(message = "Slot date is required")
    private LocalDate slotDate;

    /**
     * Optional override for opening time; defaults to service centre openTime if omitted.
     */
    private LocalTime startTime;

    /**
     * Optional override for closing time; defaults to service centre closeTime if omitted.
     */
    private LocalTime endTime;

    /**
     * Optional override for slot duration in minutes; defaults to service centre avgServiceMinutes if omitted.
     */
    @Min(value = 5, message = "Slot duration must be at least 5 minutes")
    @Max(value = 180, message = "Slot duration cannot exceed 180 minutes")
    private Integer slotDurationMinutes;

    @Min(value = 1, message = "Slot capacity must be at least 1")
    @Max(value = 20, message = "Slot capacity cannot exceed 20")
    private Integer maxCapacity = 1;
}
