package com.queueflow.repository;

import com.queueflow.entity.ServiceCentre;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ServiceCentreRepository extends JpaRepository<ServiceCentre, Long> {

    Optional<ServiceCentre> findByOwnerId(Long ownerId);

    boolean existsByOwnerId(Long ownerId);

    @Query("""
            SELECT sc FROM ServiceCentre sc
            WHERE sc.approved = true
              AND sc.active = true
              AND (:category IS NULL OR :category = '' OR LOWER(sc.category) = LOWER(:category))
              AND (:search IS NULL OR :search = ''
                   OR LOWER(sc.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(sc.city) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(sc.address) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(sc.category) LIKE LOWER(CONCAT('%', :search, '%')))
            ORDER BY sc.name ASC
            """)
    List<ServiceCentre> searchPublicCentres(
            @Param("category") String category,
            @Param("search") String search
    );

    @Query("SELECT DISTINCT sc.category FROM ServiceCentre sc WHERE sc.approved = true AND sc.active = true ORDER BY sc.category ASC")
    List<String> findDistinctApprovedCategories();

    @Query("SELECT sc FROM ServiceCentre sc JOIN FETCH sc.owner ORDER BY sc.createdAt DESC")
    List<ServiceCentre> findAllWithOwnerOrderByCreatedAtDesc();

    long countByApprovedTrueAndActiveTrue();

    long countByApprovedFalse();
}
