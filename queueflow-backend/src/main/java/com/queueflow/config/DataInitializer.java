package com.queueflow.config;

import com.queueflow.entity.Role;
import com.queueflow.entity.User;
import com.queueflow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.seed.admin-email:}")
    private String adminEmail;

    @Value("${app.seed.admin-password:}")
    private String adminPassword;

    @Value("${app.seed.admin-name:System Administrator}")
    private String adminName;

    @Override
    public void run(String... args) {
        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            log.info("Admin seed env vars (ADMIN_EMAIL / ADMIN_PASSWORD) not set; skipping automatic admin bootstrap.");
            return;
        }

        if (userRepository.existsByEmailIgnoreCase(adminEmail.trim())) {
            return;
        }

        User admin = User.builder()
                .fullName(adminName.trim())
                .email(adminEmail.trim().toLowerCase())
                .passwordHash(passwordEncoder.encode(adminPassword))
                .role(Role.ADMIN)
                .active(true)
                .build();

        userRepository.save(admin);
        log.info("Bootstrap ADMIN account created for {}", admin.getEmail());
    }
}
