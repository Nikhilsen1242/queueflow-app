package com.queueflow.service;

import com.queueflow.dto.appointment.AppointmentResponse;
import com.queueflow.dto.appointment.BookAppointmentRequest;
import com.queueflow.dto.appointment.QueueOverviewResponse;
import com.queueflow.entity.Appointment;
import com.queueflow.entity.Appointment.AppointmentStatus;
import com.queueflow.entity.ServiceCentre;
import com.queueflow.entity.TimeSlot;
import com.queueflow.entity.TimeSlot.SlotStatus;
import com.queueflow.entity.User;
import com.queueflow.exception.BadRequestException;
import com.queueflow.exception.ConflictException;
import com.queueflow.exception.ResourceNotFoundException;
import com.queueflow.repository.AppointmentRepository;
import com.queueflow.repository.ServiceCentreRepository;
import com.queueflow.repository.TimeSlotRepository;
import com.queueflow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final TimeSlotRepository timeSlotRepository;
    private final ServiceCentreRepository serviceCentreRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final EmailNotificationService emailNotificationService;

    /**
     * Books an appointment inside a @Transactional boundary using JPA Optimistic Locking (@Version)
     * on TimeSlot to guarantee no double-booking under concurrent requests.
     */
    @Transactional
    public AppointmentResponse bookAppointment(Long customerId, BookAppointmentRequest request) {
        User customer = userRepository.findById(customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer account not found."));

        TimeSlot slot = timeSlotRepository.findById(request.getTimeSlotId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected time slot was not found."));

        ServiceCentre centre = slot.getServiceCentre();
        if (!centre.isApproved() || !centre.isActive()) {
            throw new BadRequestException("This clinic or service centre is not currently accepting bookings.");
        }

        if (slot.getSlotDate().isBefore(LocalDate.now())) {
            throw new BadRequestException("Cannot book an appointment in the past.");
        }

        if (slot.getStatus() != SlotStatus.AVAILABLE || slot.getBookedCount() >= slot.getMaxCapacity()) {
            throw new ConflictException("This time slot is already booked or unavailable.");
        }

        boolean alreadyBooked = appointmentRepository.existsByCustomerIdAndTimeSlotIdAndStatusIn(
                customerId,
                slot.getId(),
                List.of(AppointmentStatus.BOOKED, AppointmentStatus.SERVING)
        );
        if (alreadyBooked) {
            throw new ConflictException("You already have an active appointment in this time slot.");
        }

        int newBookedCount = slot.getBookedCount() + 1;
        slot.setBookedCount(newBookedCount);
        if (newBookedCount >= slot.getMaxCapacity()) {
            slot.setStatus(SlotStatus.BOOKED);
        }
        // Flush immediately so @Version Optimistic Locking conflict is detected inside this transaction
        timeSlotRepository.saveAndFlush(slot);

        Integer currentMaxToken = appointmentRepository.findMaxTokenNumberByCentreAndDate(
                centre.getId(),
                slot.getSlotDate()
        );
        int nextToken = (currentMaxToken != null ? currentMaxToken : 0) + 1;

        Appointment appointment = Appointment.builder()
                .customer(customer)
                .serviceCentre(centre)
                .timeSlot(slot)
                .appointmentDate(slot.getSlotDate())
                .tokenNumber(nextToken)
                .status(AppointmentStatus.BOOKED)
                .notes(request.getNotes() != null ? request.getNotes().trim() : null)
                .build();

        Appointment saved = appointmentRepository.save(appointment);

        log.info(
                "[QueueFlow Notification] Booking confirmed for {} at '{}' on {} ({} - {}). Assigned Token #{}",
                customer.getEmail(),
                centre.getName(),
                slot.getSlotDate(),
                slot.getStartTime(),
                slot.getEndTime(),
                saved.getTokenNumber()
        );

        broadcastQueueUpdate(centre.getId(), slot.getSlotDate());
        emailNotificationService.sendBookingConfirmation(
                customer.getEmail(),
                customer.getFullName(),
                centre.getName(),
                centre.getAddress() + ", " + centre.getCity(),
                slot.getSlotDate(),
                slot.getStartTime(),
                slot.getEndTime(),
                saved.getTokenNumber(),
                saved.getId()
        );
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getCustomerAppointments(Long customerId) {
        return appointmentRepository.findByCustomerIdWithDetails(customerId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AppointmentResponse getCustomerAppointmentById(Long customerId, Long appointmentId) {
        Appointment appointment = appointmentRepository.findByIdWithDetails(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found."));

        if (!appointment.getCustomer().getId().equals(customerId)) {
            throw new BadRequestException("You do not have permission to view this appointment.");
        }
        return toResponse(appointment);
    }

    @Transactional
    public AppointmentResponse cancelCustomerAppointment(Long customerId, Long appointmentId) {
        Appointment appointment = appointmentRepository.findByIdWithDetails(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found."));

        if (!appointment.getCustomer().getId().equals(customerId)) {
            throw new BadRequestException("You do not have permission to cancel this appointment.");
        }

        if (appointment.getStatus() != AppointmentStatus.BOOKED) {
            throw new BadRequestException("Only upcoming BOOKED appointments can be cancelled.");
        }

        appointment.setStatus(AppointmentStatus.CANCELLED);
        releaseSlotCapacity(appointment.getTimeSlot());
        Appointment saved = appointmentRepository.save(appointment);

        log.info(
                "[QueueFlow Notification] Customer {} cancelled Token #{} at '{}' for {}",
                appointment.getCustomer().getEmail(),
                appointment.getTokenNumber(),
                appointment.getServiceCentre().getName(),
                appointment.getAppointmentDate()
        );

        broadcastQueueUpdate(appointment.getServiceCentre().getId(), appointment.getAppointmentDate());
        emailNotificationService.sendBookingCancelled(
                appointment.getCustomer().getEmail(),
                appointment.getCustomer().getFullName(),
                appointment.getServiceCentre().getName(),
                appointment.getAppointmentDate(),
                appointment.getTimeSlot().getStartTime(),
                appointment.getTimeSlot().getEndTime(),
                appointment.getTokenNumber(),
                "by customer"
        );
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getProviderQueue(Long providerUserId, LocalDate date) {
        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre profile not found."));

        LocalDate targetDate = date != null ? date : LocalDate.now();
        return appointmentRepository.findQueueForCentreAndDate(centre.getId(), targetDate)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public QueueOverviewResponse callNextToken(Long providerUserId, LocalDate date) {
        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre profile not found."));

        LocalDate targetDate = date != null ? date : LocalDate.now();

        Optional<Appointment> currentlyServingOpt = appointmentRepository
                .findFirstByServiceCentreIdAndAppointmentDateAndStatusOrderByTokenNumberAsc(
                        centre.getId(),
                        targetDate,
                        AppointmentStatus.SERVING
                );

        Optional<Appointment> nextWaitingOpt = appointmentRepository
                .findFirstByServiceCentreIdAndAppointmentDateAndStatusOrderByTokenNumberAsc(
                        centre.getId(),
                        targetDate,
                        AppointmentStatus.BOOKED
                );

        if (currentlyServingOpt.isEmpty() && nextWaitingOpt.isEmpty()) {
            throw new BadRequestException("There are no waiting or active tokens in the queue for " + targetDate + ".");
        }

        if (currentlyServingOpt.isPresent()) {
            Appointment current = currentlyServingOpt.get();
            current.setStatus(AppointmentStatus.COMPLETED);
            appointmentRepository.save(current);
            log.info("[QueueFlow Queue] Token #{} completed at '{}'", current.getTokenNumber(), centre.getName());
        }

        if (nextWaitingOpt.isPresent()) {
            Appointment next = nextWaitingOpt.get();
            next.setStatus(AppointmentStatus.SERVING);
            appointmentRepository.save(next);
            log.info(
                    "[QueueFlow Notification] Now serving Token #{} ({}) at '{}'",
                    next.getTokenNumber(),
                    next.getCustomer().getFullName(),
                    centre.getName()
            );
        }

        notifyTurnApproaching(centre.getId(), targetDate);
        return broadcastAndReturnOverview(centre, targetDate);
    }

    /**
     * Verifies a QR code payload (QF:<appointmentId>:<tokenNumber>) or token code (#<token> / ID)
     * and checks the customer in by marking the appointment as SERVING.
     */
    @Transactional
    public AppointmentResponse checkInAppointment(Long providerUserId, String rawCode, LocalDate date) {
        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre profile not found."));

        LocalDate targetDate = date != null ? date : LocalDate.now();
        String code = rawCode == null ? "" : rawCode.trim();
        if (code.isEmpty()) {
            throw new BadRequestException("Token code or QR payload is required.");
        }

        Appointment appointment = resolveAppointmentForCheckIn(centre.getId(), targetDate, code);

        if (appointment.getStatus() == AppointmentStatus.SERVING) {
            return toResponse(appointment);
        }

        if (appointment.getStatus() != AppointmentStatus.BOOKED) {
            throw new BadRequestException(
                    "Only BOOKED appointments can be checked in (current status: " + appointment.getStatus() + ")."
            );
        }

        // Keep single currently-serving token consistent with live queue overview
        appointmentRepository
                .findFirstByServiceCentreIdAndAppointmentDateAndStatusOrderByTokenNumberAsc(
                        centre.getId(),
                        appointment.getAppointmentDate(),
                        AppointmentStatus.SERVING
                )
                .filter(existing -> !existing.getId().equals(appointment.getId()))
                .ifPresent(existing -> {
                    existing.setStatus(AppointmentStatus.COMPLETED);
                    appointmentRepository.save(existing);
                    log.info("[QueueFlow Queue] Auto-completed previous serving Token #{} on check-in at '{}'",
                            existing.getTokenNumber(), centre.getName());
                });

        appointment.setStatus(AppointmentStatus.SERVING);
        Appointment saved = appointmentRepository.save(appointment);

        log.info(
                "[QueueFlow Check-in] Token #{} (Appt #{}) checked in as SERVING at '{}'",
                saved.getTokenNumber(),
                saved.getId(),
                centre.getName()
        );

        notifyTurnApproaching(centre.getId(), saved.getAppointmentDate());
        broadcastQueueUpdate(centre.getId(), saved.getAppointmentDate());
        return toResponse(saved);
    }

    @Transactional
    public AppointmentResponse markCompleted(Long providerUserId, Long appointmentId) {
        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre profile not found."));

        Appointment appointment = appointmentRepository.findByIdWithDetails(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found."));

        if (!appointment.getServiceCentre().getId().equals(centre.getId())) {
            throw new BadRequestException("You do not have permission to update this appointment.");
        }

        if (appointment.getStatus() != AppointmentStatus.SERVING
                && appointment.getStatus() != AppointmentStatus.BOOKED) {
            throw new BadRequestException("Only SERVING or BOOKED appointments can be marked completed.");
        }

        appointment.setStatus(AppointmentStatus.COMPLETED);
        Appointment saved = appointmentRepository.save(appointment);

        log.info("[QueueFlow Queue] Token #{} marked COMPLETED at '{}'", saved.getTokenNumber(), centre.getName());
        broadcastQueueUpdate(centre.getId(), saved.getAppointmentDate());
        return toResponse(saved);
    }

    @Transactional
    public AppointmentResponse markNoShowOrCancel(
            Long providerUserId,
            Long appointmentId,
            AppointmentStatus targetStatus
    ) {
        if (targetStatus != AppointmentStatus.NO_SHOW && targetStatus != AppointmentStatus.CANCELLED) {
            throw new BadRequestException("Target status must be NO_SHOW or CANCELLED.");
        }

        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre profile not found."));

        Appointment appointment = appointmentRepository.findByIdWithDetails(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found."));

        if (!appointment.getServiceCentre().getId().equals(centre.getId())) {
            throw new BadRequestException("You do not have permission to update this appointment.");
        }

        if (appointment.getStatus() != AppointmentStatus.BOOKED
                && appointment.getStatus() != AppointmentStatus.SERVING) {
            throw new BadRequestException("Only BOOKED or SERVING appointments can be updated.");
        }

        if (appointment.getStatus() == AppointmentStatus.BOOKED && targetStatus == AppointmentStatus.CANCELLED) {
            releaseSlotCapacity(appointment.getTimeSlot());
        }

        appointment.setStatus(targetStatus);
        Appointment saved = appointmentRepository.save(appointment);

        log.info(
                "[QueueFlow Notification] Token #{} marked {} at '{}'",
                saved.getTokenNumber(),
                targetStatus,
                centre.getName()
        );
        broadcastQueueUpdate(centre.getId(), saved.getAppointmentDate());
        if (targetStatus == AppointmentStatus.CANCELLED) {
            emailNotificationService.sendBookingCancelled(
                    saved.getCustomer().getEmail(),
                    saved.getCustomer().getFullName(),
                    centre.getName(),
                    saved.getAppointmentDate(),
                    saved.getTimeSlot().getStartTime(),
                    saved.getTimeSlot().getEndTime(),
                    saved.getTokenNumber(),
                    "by service centre"
            );
        }
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public QueueOverviewResponse getLiveQueueOverview(Long centreId, LocalDate date) {
        ServiceCentre centre = serviceCentreRepository.findById(centreId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre not found."));

        LocalDate targetDate = date != null ? date : LocalDate.now();
        return buildQueueOverview(centre, targetDate);
    }

    private Appointment resolveAppointmentForCheckIn(Long centreId, LocalDate targetDate, String code) {
        String upper = code.toUpperCase();
        if (upper.startsWith("QF:")) {
            String[] parts = upper.split(":");
            if (parts.length < 2) {
                throw new BadRequestException("Invalid QR code format.");
            }
            Long apptId = parsePositiveLong(parts[1], "Invalid appointment ID in QR code.");
            Appointment appt = appointmentRepository.findByIdWithDetails(apptId)
                    .orElseThrow(() -> new ResourceNotFoundException("No appointment found for QR code."));
            if (!appt.getServiceCentre().getId().equals(centreId)) {
                throw new BadRequestException("This QR code does not belong to your service centre.");
            }
            if (parts.length >= 3 && !parts[2].isBlank()) {
                int tokenNum = (int) parsePositiveLong(parts[2], "Invalid token number in QR code.");
                if (!appt.getTokenNumber().equals(tokenNum)) {
                    throw new BadRequestException("QR code token number does not match appointment.");
                }
            }
            return appt;
        }

        if (code.startsWith("#")) {
            int tokenNum = (int) parsePositiveLong(code.substring(1).trim(), "Invalid token number.");
            return appointmentRepository.findByCentreAndDateAndTokenNumberWithDetails(centreId, targetDate, tokenNum)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Token #" + tokenNum + " not found for " + targetDate + "."
                    ));
        }

        long numeric = parsePositiveLong(code, "Enter a valid QR code (QF:id:token), #token, or appointment ID.");
        Optional<Appointment> byId = appointmentRepository.findByIdWithDetails(numeric)
                .filter(a -> a.getServiceCentre().getId().equals(centreId));
        if (byId.isPresent()) {
            return byId.get();
        }
        return appointmentRepository.findByCentreAndDateAndTokenNumberWithDetails(centreId, targetDate, (int) numeric)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No appointment or Token #" + numeric + " found for " + targetDate + "."
                ));
    }

    private long parsePositiveLong(String value, String errorMessage) {
        try {
            long parsed = Long.parseLong(value);
            if (parsed <= 0) {
                throw new BadRequestException(errorMessage);
            }
            return parsed;
        } catch (NumberFormatException ex) {
            throw new BadRequestException(errorMessage);
        }
    }

    private void notifyTurnApproaching(Long centreId, LocalDate date) {
        List<Appointment> waiting = appointmentRepository.findByCentreDateAndStatusWithCustomer(
                centreId,
                date,
                AppointmentStatus.BOOKED
        );
        // waiting.get(0) is next (1 away), index 1 is 2 tokens away, index 2 is 3 tokens away
        for (int idx : new int[]{1, 2}) {
            if (idx < waiting.size()) {
                Appointment upcoming = waiting.get(idx);
                int tokensAway = idx + 1;
                emailNotificationService.sendTurnApproaching(
                        upcoming.getCustomer().getEmail(),
                        upcoming.getCustomer().getFullName(),
                        upcoming.getServiceCentre().getName(),
                        upcoming.getAppointmentDate(),
                        upcoming.getTokenNumber(),
                        tokensAway
                );
            }
        }
    }

    private void releaseSlotCapacity(TimeSlot slot) {
        int updatedCount = Math.max(0, slot.getBookedCount() - 1);
        slot.setBookedCount(updatedCount);
        if (slot.getStatus() == SlotStatus.BOOKED && updatedCount < slot.getMaxCapacity()) {
            slot.setStatus(SlotStatus.AVAILABLE);
        }
        timeSlotRepository.save(slot);
    }

    private void broadcastQueueUpdate(Long centreId, LocalDate date) {
        if (!date.equals(LocalDate.now())) {
            return;
        }
        serviceCentreRepository.findById(centreId).ifPresent(centre -> broadcastAndReturnOverview(centre, date));
    }

    private QueueOverviewResponse broadcastAndReturnOverview(ServiceCentre centre, LocalDate date) {
        QueueOverviewResponse overview = buildQueueOverview(centre, date);
        String destination = "/topic/queue/" + centre.getId();
        messagingTemplate.convertAndSend(destination, overview);
        return overview;
    }

    private QueueOverviewResponse buildQueueOverview(ServiceCentre centre, LocalDate date) {
        List<Appointment> queue = appointmentRepository.findQueueForCentreAndDate(centre.getId(), date);

        Appointment currentlyServing = queue.stream()
                .filter(a -> a.getStatus() == AppointmentStatus.SERVING)
                .findFirst()
                .orElse(null);

        List<Integer> waitingTokens = queue.stream()
                .filter(a -> a.getStatus() == AppointmentStatus.BOOKED)
                .map(Appointment::getTokenNumber)
                .toList();

        int completedCount = (int) queue.stream()
                .filter(a -> a.getStatus() == AppointmentStatus.COMPLETED)
                .count();

        int totalActiveCount = (int) queue.stream()
                .filter(a -> a.getStatus() != AppointmentStatus.CANCELLED
                        && a.getStatus() != AppointmentStatus.NO_SHOW)
                .count();

        return QueueOverviewResponse.builder()
                .serviceCentreId(centre.getId())
                .serviceCentreName(centre.getName())
                .category(centre.getCategory())
                .queueDate(date)
                .avgServiceMinutes(centre.getAvgServiceMinutes())
                .currentlyServingToken(currentlyServing != null ? currentlyServing.getTokenNumber() : null)
                .currentlyServingAppointmentId(currentlyServing != null ? currentlyServing.getId() : null)
                .nextWaitingToken(waitingTokens.isEmpty() ? null : waitingTokens.get(0))
                .waitingCount(waitingTokens.size())
                .completedCount(completedCount)
                .totalActiveCount(totalActiveCount)
                .waitingTokens(waitingTokens)
                .updatedAt(LocalDateTime.now())
                .build();
    }

    public AppointmentResponse toResponse(Appointment appointment) {
        return AppointmentResponse.builder()
                .id(appointment.getId())
                .customerId(appointment.getCustomer().getId())
                .customerName(appointment.getCustomer().getFullName())
                .customerPhone(appointment.getCustomer().getPhone())
                .serviceCentreId(appointment.getServiceCentre().getId())
                .serviceCentreName(appointment.getServiceCentre().getName())
                .serviceCentreCategory(appointment.getServiceCentre().getCategory())
                .serviceCentreAddress(
                        appointment.getServiceCentre().getAddress() + ", " + appointment.getServiceCentre().getCity()
                )
                .timeSlotId(appointment.getTimeSlot().getId())
                .appointmentDate(appointment.getAppointmentDate())
                .slotStartTime(appointment.getTimeSlot().getStartTime())
                .slotEndTime(appointment.getTimeSlot().getEndTime())
                .tokenNumber(appointment.getTokenNumber())
                .status(appointment.getStatus())
                .notes(appointment.getNotes())
                .avgServiceMinutes(appointment.getServiceCentre().getAvgServiceMinutes())
                .createdAt(appointment.getCreatedAt())
                .updatedAt(appointment.getUpdatedAt())
                .build();
    }
}
