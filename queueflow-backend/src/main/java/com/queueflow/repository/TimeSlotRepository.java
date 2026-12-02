package com.queueflow.repository;

import com.queueflow.entity.TimeSlot;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public interface TimeSlotRepository extends JpaRepository<TimeSlot, Long> {

    List<TimeSlot> findByServiceCentreIdAndSlotDateOrderByStartTimeAsc(Long serviceCentreId, LocalDate slotDate);

    boolean existsByServiceCentreIdAndSlotDateAndStartTime(
            Long serviceCentreId,
            LocalDate slotDate,
            LocalTime startTime
    );

    List<TimeSlot> findByServiceCentreIdAndSlotDateGreaterThanEqualOrderBySlotDateAscStartTimeAsc(
            Long serviceCentreId,
            LocalDate fromDate
    );
}
