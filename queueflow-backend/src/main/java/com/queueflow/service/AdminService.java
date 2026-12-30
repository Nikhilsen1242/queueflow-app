package com.queueflow.service;

import com.queueflow.dto.admin.AdminStatsResponse;
import com.queueflow.dto.admin.ProviderAdminResponse;
import com.queueflow.dto.admin.UserAdminResponse;
import com.queueflow.dto.appointment.AppointmentResponse;
import com.queueflow.entity.Appointment;
import com.queueflow.entity.Appointment.AppointmentStatus;
import com.queueflow.entity.Role;
import com.queueflow.entity.ServiceCentre;
import com.queueflow.entity.User;
import com.queueflow.exception.BadRequestException;
import com.queueflow.exception.ResourceNotFoundException;
import com.queueflow.repository.AppointmentRepository;
import com.queueflow.repository.ServiceCentreRepository;
import com.queueflow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final ServiceCentreRepository serviceCentreRepository;
    private final UserRepository userRepository;
    private final AppointmentRepository appointmentRepository;

    @Transactional(readOnly = true)
    public List<ProviderAdminResponse> getAllProviderCentres() {
        return serviceCentreRepository.findAllWithOwnerOrderByCreatedAtDesc()
                .stream()
                .map(this::toProviderAdminResponse)
                .toList();
    }

    @Transactional
    public ProviderAdminResponse updateApprovalStatus(Long centreId, boolean approved) {
        ServiceCentre centre = serviceCentreRepository.findById(centreId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre not found."));
        centre.setApproved(approved);
        ServiceCentre saved = serviceCentreRepository.save(centre);
        log.info("[QueueFlow Admin] Service centre '{}' approval set to {}", saved.getName(), approved);
        return toProviderAdminResponse(saved);
    }

    @Transactional
    public ProviderAdminResponse updateActiveStatus(Long centreId, boolean active) {
        ServiceCentre centre = serviceCentreRepository.findById(centreId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre not found."));
        centre.setActive(active);
        ServiceCentre saved = serviceCentreRepository.save(centre);
        log.info("[QueueFlow Admin] Service centre '{}' active status set to {}", saved.getName(), active);
        return toProviderAdminResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<UserAdminResponse> getAllUsers() {
        return userRepository.findByRoleInOrderByCreatedAtDesc(List.of(Role.CUSTOMER, Role.PROVIDER))
                .stream()
                .map(this::toUserAdminResponse)
                .toList();
    }

    @Transactional
    public UserAdminResponse updateUserActiveStatus(Long userId, boolean active, Long currentAdminId) {
        if (userId.equals(currentAdminId) && !active) {
            throw new BadRequestException("You cannot deactivate your own admin account.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
        if (user.getRole() == Role.ADMIN && !active) {
            throw new BadRequestException("Admin accounts cannot be soft-deleted here.");
        }
        user.setActive(active);
        User saved = userRepository.save(user);
        log.info("[QueueFlow Admin] User #{} ({}) active status set to {}", saved.getId(), saved.getEmail(), active);
        return toUserAdminResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getAllAppointments() {
        return appointmentRepository.findAllWithDetailsOrderByCreatedAtDesc()
                .stream()
                .map(this::toAppointmentResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminStatsResponse getPlatformStats() {
        return AdminStatsResponse.builder()
                .totalCustomers(userRepository.countByRole(Role.CUSTOMER))
                .totalProviders(userRepository.countByRole(Role.PROVIDER))
                .totalServiceCentres(serviceCentreRepository.count())
                .approvedActiveCentres(serviceCentreRepository.countByApprovedTrueAndActiveTrue())
                .pendingApprovalCentres(serviceCentreRepository.countByApprovedFalse())
                .totalAppointments(appointmentRepository.count())
                .todayAppointments(appointmentRepository.countByAppointmentDate(LocalDate.now()))
                .completedAppointments(appointmentRepository.countByStatus(AppointmentStatus.COMPLETED))
                .build();
    }

    private UserAdminResponse toUserAdminResponse(User user) {
        return UserAdminResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .role(user.getRole())
                .active(user.isActive())
                .createdAt(user.getCreatedAt())
                .build();
    }

    private AppointmentResponse toAppointmentResponse(Appointment appointment) {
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

    private ProviderAdminResponse toProviderAdminResponse(ServiceCentre centre) {
        return ProviderAdminResponse.builder()
                .serviceCentreId(centre.getId())
                .ownerId(centre.getOwner().getId())
                .ownerName(centre.getOwner().getFullName())
                .ownerEmail(centre.getOwner().getEmail())
                .ownerPhone(centre.getOwner().getPhone())
                .ownerActive(centre.getOwner().isActive())
                .centreName(centre.getName())
                .category(centre.getCategory())
                .city(centre.getCity())
                .address(centre.getAddress())
                .avgServiceMinutes(centre.getAvgServiceMinutes())
                .openTime(centre.getOpenTime())
                .closeTime(centre.getCloseTime())
                .approved(centre.isApproved())
                .active(centre.isActive())
                .createdAt(centre.getCreatedAt())
                .build();
    }
}
