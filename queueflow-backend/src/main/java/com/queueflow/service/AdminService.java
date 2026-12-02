package com.queueflow.service;

import com.queueflow.dto.admin.AdminStatsResponse;
import com.queueflow.dto.admin.ProviderAdminResponse;
import com.queueflow.entity.Appointment.AppointmentStatus;
import com.queueflow.entity.Role;
import com.queueflow.entity.ServiceCentre;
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
