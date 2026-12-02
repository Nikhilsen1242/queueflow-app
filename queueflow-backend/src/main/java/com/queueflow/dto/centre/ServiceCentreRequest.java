package com.queueflow.dto.centre;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ServiceCentreRequest {

    @NotBlank(message = "Service centre name is required")
    @Size(min = 2, max = 150, message = "Name must be between 2 and 150 characters")
    private String name;

    @NotBlank(message = "Category is required")
    @Size(min = 2, max = 60, message = "Category must be between 2 and 60 characters")
    private String category;

    @Size(max = 500, message = "Description cannot exceed 500 characters")
    private String description;

    @NotBlank(message = "Address is required")
    @Size(min = 5, max = 255, message = "Address must be between 5 and 255 characters")
    private String address;

    @NotBlank(message = "City is required")
    @Size(min = 2, max = 80, message = "City must be between 2 and 80 characters")
    private String city;

    @Pattern(regexp = "^$|^[0-9+\\-\\s]{7,20}$", message = "Please enter a valid contact phone number")
    private String contactPhone;

    @NotNull(message = "Average service time per token is required")
    @Min(value = 5, message = "Average service time must be at least 5 minutes")
    @Max(value = 180, message = "Average service time cannot exceed 180 minutes")
    private Integer avgServiceMinutes;

    @NotNull(message = "Opening time is required")
    private LocalTime openTime;

    @NotNull(message = "Closing time is required")
    private LocalTime closeTime;
}
