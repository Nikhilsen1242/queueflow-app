package com.queueflow.repository;

import com.queueflow.entity.Appointment;
import com.queueflow.entity.Appointment.AppointmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    @Query("""
            SELECT COALESCE(MAX(a.tokenNumber), 0)
            FROM Appointment a
            WHERE a.serviceCentre.id = :centreId
              AND a.appointmentDate = :date
            """)
    Integer findMaxTokenNumberByCentreAndDate(
            @Param("centreId") Long centreId,
            @Param("date") LocalDate date
    );

    boolean existsByCustomerIdAndTimeSlotIdAndStatusIn(
            Long customerId,
            Long timeSlotId,
            Collection<AppointmentStatus> statuses
    );

    @Query("""
            SELECT a FROM Appointment a
            JOIN FETCH a.serviceCentre sc
            JOIN FETCH a.timeSlot ts
            JOIN FETCH a.customer c
            WHERE a.customer.id = :customerId
            ORDER BY a.appointmentDate DESC, ts.startTime DESC, a.tokenNumber DESC
            """)
    List<Appointment> findByCustomerIdWithDetails(@Param("customerId") Long customerId);

    @Query("""
            SELECT a FROM Appointment a
            JOIN FETCH a.serviceCentre sc
            JOIN FETCH a.timeSlot ts
            JOIN FETCH a.customer c
            WHERE a.id = :appointmentId
            """)
    Optional<Appointment> findByIdWithDetails(@Param("appointmentId") Long appointmentId);

    @Query("""
            SELECT a FROM Appointment a
            JOIN FETCH a.customer c
            JOIN FETCH a.timeSlot ts
            JOIN FETCH a.serviceCentre sc
            WHERE a.serviceCentre.id = :centreId
              AND a.appointmentDate = :date
            ORDER BY a.tokenNumber ASC
            """)
    List<Appointment> findQueueForCentreAndDate(
            @Param("centreId") Long centreId,
            @Param("date") LocalDate date
    );

    Optional<Appointment> findFirstByServiceCentreIdAndAppointmentDateAndStatusOrderByTokenNumberAsc(
            Long centreId,
            LocalDate date,
            AppointmentStatus status
    );

    @Query("""
            SELECT a FROM Appointment a
            JOIN FETCH a.customer c
            JOIN FETCH a.timeSlot ts
            JOIN FETCH a.serviceCentre sc
            WHERE a.serviceCentre.id = :centreId
              AND a.appointmentDate = :date
              AND a.tokenNumber = :tokenNumber
            """)
    Optional<Appointment> findByCentreAndDateAndTokenNumberWithDetails(
            @Param("centreId") Long centreId,
            @Param("date") LocalDate date,
            @Param("tokenNumber") Integer tokenNumber
    );

    @Query("""
            SELECT a FROM Appointment a
            JOIN FETCH a.customer c
            JOIN FETCH a.serviceCentre sc
            WHERE a.serviceCentre.id = :centreId
              AND a.appointmentDate = :date
              AND a.status = :status
            ORDER BY a.tokenNumber ASC
            """)
    List<Appointment> findByCentreDateAndStatusWithCustomer(
            @Param("centreId") Long centreId,
            @Param("date") LocalDate date,
            @Param("status") AppointmentStatus status
    );

    @Query("""
            SELECT a FROM Appointment a
            JOIN FETCH a.customer c
            JOIN FETCH a.serviceCentre sc
            JOIN FETCH a.timeSlot ts
            ORDER BY a.createdAt DESC
            """)
    List<Appointment> findAllWithDetailsOrderByCreatedAtDesc();

    long countByAppointmentDate(LocalDate date);

    long countByStatus(AppointmentStatus status);
}
