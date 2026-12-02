package com.queueflow.service;

import com.queueflow.dto.centre.GenerateSlotsRequest;
import com.queueflow.dto.centre.TimeSlotResponse;
import com.queueflow.entity.ServiceCentre;
import com.queueflow.entity.TimeSlot;
import com.queueflow.entity.TimeSlot.SlotStatus;
import com.queueflow.exception.BadRequestException;
import com.queueflow.exception.ConflictException;
import com.queueflow.exception.ResourceNotFoundException;
import com.queueflow.repository.ServiceCentreRepository;
import com.queueflow.repository.TimeSlotRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class TimeSlotService {

    private final TimeSlotRepository timeSlotRepository;
    private final ServiceCentreRepository serviceCentreRepository;

    @Transactional
    public List<TimeSlotResponse> generateDailySlots(Long providerUserId, GenerateSlotsRequest request) {
        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Please create your clinic/service centre profile before generating time slots."
                ));

        LocalDate slotDate = request.getSlotDate();
        if (slotDate.isBefore(LocalDate.now())) {
            throw new BadRequestException("Cannot generate slots for a past date.");
        }

        LocalTime startTime = request.getStartTime() != null ? request.getStartTime() : centre.getOpenTime();
        LocalTime endTime = request.getEndTime() != null ? request.getEndTime() : centre.getCloseTime();
        int duration = request.getSlotDurationMinutes() != null
                ? request.getSlotDurationMinutes()
                : centre.getAvgServiceMinutes();
        int maxCapacity = request.getMaxCapacity() != null ? request.getMaxCapacity() : 1;

        if (!endTime.isAfter(startTime)) {
            throw new BadRequestException("End time must be after start time.");
        }
        if (duration < 5) {
            throw new BadRequestException("Slot duration must be at least 5 minutes.");
        }

        List<TimeSlot> toSave = new ArrayList<>();
        LocalTime cursor = startTime;
        while (!cursor.plusMinutes(duration).isAfter(endTime)) {
            LocalTime slotEnd = cursor.plusMinutes(duration);
            boolean exists = timeSlotRepository.existsByServiceCentreIdAndSlotDateAndStartTime(
                    centre.getId(),
                    slotDate,
                    cursor
            );
            if (!exists) {
                toSave.add(TimeSlot.builder()
                        .serviceCentre(centre)
                        .slotDate(slotDate)
                        .startTime(cursor)
                        .endTime(slotEnd)
                        .maxCapacity(maxCapacity)
                        .bookedCount(0)
                        .status(SlotStatus.AVAILABLE)
                        .build());
            }
            if (slotEnd.equals(LocalTime.MAX) || slotEnd.isBefore(cursor)) {
                break;
            }
            cursor = slotEnd;
        }

        if (!toSave.isEmpty()) {
            timeSlotRepository.saveAll(toSave);
        }

        return timeSlotRepository.findByServiceCentreIdAndSlotDateOrderByStartTimeAsc(centre.getId(), slotDate)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TimeSlotResponse> getProviderSlots(Long providerUserId, LocalDate date) {
        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre profile not found."));

        List<TimeSlot> slots = date != null
                ? timeSlotRepository.findByServiceCentreIdAndSlotDateOrderByStartTimeAsc(centre.getId(), date)
                : timeSlotRepository.findByServiceCentreIdAndSlotDateGreaterThanEqualOrderBySlotDateAscStartTimeAsc(
                        centre.getId(),
                        LocalDate.now()
                );

        return slots.stream().map(this::toResponse).toList();
    }

    @Transactional
    public TimeSlotResponse toggleSlotBlock(Long providerUserId, Long slotId) {
        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre profile not found."));

        TimeSlot slot = timeSlotRepository.findById(slotId)
                .orElseThrow(() -> new ResourceNotFoundException("Time slot not found."));

        if (!slot.getServiceCentre().getId().equals(centre.getId())) {
            throw new BadRequestException("You do not have permission to modify this time slot.");
        }

        if (slot.getStatus() == SlotStatus.BLOCKED) {
            slot.setStatus(slot.getBookedCount() >= slot.getMaxCapacity() ? SlotStatus.BOOKED : SlotStatus.AVAILABLE);
        } else {
            if (slot.getBookedCount() > 0) {
                throw new ConflictException("Cannot block a time slot that already has active bookings.");
            }
            slot.setStatus(SlotStatus.BLOCKED);
        }

        return toResponse(timeSlotRepository.save(slot));
    }

    @Transactional(readOnly = true)
    public List<TimeSlotResponse> getPublicSlotsForCentre(Long centreId, LocalDate date) {
        ServiceCentre centre = serviceCentreRepository.findById(centreId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre not found."));

        if (!centre.isApproved() || !centre.isActive()) {
            throw new ResourceNotFoundException("Service centre is currently unavailable.");
        }

        LocalDate targetDate = date != null ? date : LocalDate.now();
        return timeSlotRepository.findByServiceCentreIdAndSlotDateOrderByStartTimeAsc(centreId, targetDate)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public TimeSlotResponse toResponse(TimeSlot slot) {
        int remaining = Math.max(0, slot.getMaxCapacity() - slot.getBookedCount());
        return TimeSlotResponse.builder()
                .id(slot.getId())
                .serviceCentreId(slot.getServiceCentre().getId())
                .slotDate(slot.getSlotDate())
                .startTime(slot.getStartTime())
                .endTime(slot.getEndTime())
                .maxCapacity(slot.getMaxCapacity())
                .bookedCount(slot.getBookedCount())
                .remainingCapacity(remaining)
                .status(slot.getStatus())
                .build();
    }
}
