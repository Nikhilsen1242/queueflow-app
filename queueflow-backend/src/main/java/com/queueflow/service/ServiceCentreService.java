package com.queueflow.service;

import com.queueflow.dto.centre.ServiceCentreRequest;
import com.queueflow.dto.centre.ServiceCentreResponse;
import com.queueflow.entity.Role;
import com.queueflow.entity.ServiceCentre;
import com.queueflow.entity.User;
import com.queueflow.exception.BadRequestException;
import com.queueflow.exception.ResourceNotFoundException;
import com.queueflow.repository.ServiceCentreRepository;
import com.queueflow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ServiceCentreService {

    private final ServiceCentreRepository serviceCentreRepository;
    private final UserRepository userRepository;

    @Transactional
    public ServiceCentreResponse upsertProviderCentre(Long providerUserId, ServiceCentreRequest request) {
        if (!request.getCloseTime().isAfter(request.getOpenTime())) {
            throw new BadRequestException("Closing time must be after opening time.");
        }

        User provider = userRepository.findById(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider user not found."));

        if (provider.getRole() != Role.PROVIDER) {
            throw new BadRequestException("Only PROVIDER accounts can manage a service centre.");
        }

        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseGet(() -> ServiceCentre.builder()
                        .owner(provider)
                        .approved(false)
                        .active(true)
                        .build());

        centre.setName(request.getName().trim());
        centre.setCategory(request.getCategory().trim());
        centre.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        centre.setAddress(request.getAddress().trim());
        centre.setCity(request.getCity().trim());
        centre.setContactPhone(request.getContactPhone() != null ? request.getContactPhone().trim() : null);
        centre.setAvgServiceMinutes(request.getAvgServiceMinutes());
        centre.setOpenTime(request.getOpenTime());
        centre.setCloseTime(request.getCloseTime());

        ServiceCentre saved = serviceCentreRepository.save(centre);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public ServiceCentreResponse getProviderCentre(Long providerUserId) {
        ServiceCentre centre = serviceCentreRepository.findByOwnerId(providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "You have not created your clinic or service centre profile yet."
                ));
        return toResponse(centre);
    }

    @Transactional(readOnly = true)
    public List<ServiceCentreResponse> searchPublicCentres(String category, String search) {
        String cleanCategory = category != null ? category.trim() : null;
        String cleanSearch = search != null ? search.trim() : null;
        return serviceCentreRepository.searchPublicCentres(cleanCategory, cleanSearch)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<String> getPublicCategories() {
        return serviceCentreRepository.findDistinctApprovedCategories();
    }

    @Transactional(readOnly = true)
    public ServiceCentreResponse getPublicCentreById(Long centreId) {
        ServiceCentre centre = serviceCentreRepository.findById(centreId)
                .orElseThrow(() -> new ResourceNotFoundException("Service centre not found."));

        if (!centre.isApproved() || !centre.isActive()) {
            throw new ResourceNotFoundException("Service centre is currently unavailable.");
        }
        return toResponse(centre);
    }

    public ServiceCentreResponse toResponse(ServiceCentre centre) {
        return ServiceCentreResponse.builder()
                .id(centre.getId())
                .ownerId(centre.getOwner().getId())
                .ownerName(centre.getOwner().getFullName())
                .name(centre.getName())
                .category(centre.getCategory())
                .description(centre.getDescription())
                .address(centre.getAddress())
                .city(centre.getCity())
                .contactPhone(centre.getContactPhone())
                .avgServiceMinutes(centre.getAvgServiceMinutes())
                .openTime(centre.getOpenTime())
                .closeTime(centre.getCloseTime())
                .approved(centre.isApproved())
                .active(centre.isActive())
                .createdAt(centre.getCreatedAt())
                .build();
    }
}
