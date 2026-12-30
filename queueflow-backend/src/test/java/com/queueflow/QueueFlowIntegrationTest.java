package com.queueflow;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.queueflow.dto.appointment.BookAppointmentRequest;
import com.queueflow.dto.appointment.CheckInRequest;
import com.queueflow.dto.auth.LoginRequest;
import com.queueflow.dto.auth.RegisterRequest;
import com.queueflow.dto.centre.GenerateSlotsRequest;
import com.queueflow.dto.centre.ServiceCentreRequest;
import com.queueflow.entity.Role;
import com.queueflow.entity.ServiceCentre;
import com.queueflow.entity.TimeSlot;
import com.queueflow.entity.User;
import com.queueflow.repository.AppointmentRepository;
import com.queueflow.repository.ServiceCentreRepository;
import com.queueflow.repository.TimeSlotRepository;
import com.queueflow.repository.UserRepository;
import com.queueflow.service.AppointmentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class QueueFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ServiceCentreRepository serviceCentreRepository;

    @Autowired
    private TimeSlotRepository timeSlotRepository;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Autowired
    private AppointmentService appointmentService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void cleanDatabase() {
        appointmentRepository.deleteAll();
        timeSlotRepository.deleteAll();
        serviceCentreRepository.deleteAll();
        userRepository.findAll().stream()
                .filter(u -> u.getRole() != Role.ADMIN)
                .forEach(userRepository::delete);
    }

    @Test
    void endToEndFlow_RegisterApproveGenerateSlotsBookAndManageQueue() throws Exception {
        // 1. Register Provider
        RegisterRequest providerReg = new RegisterRequest(
                "Dr. Alice Clinic",
                "alice@clinic.test",
                "Password123!",
                "9876543210",
                Role.PROVIDER
        );
        String providerToken = extractToken(
                mockMvc.perform(post("/api/auth/register")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(providerReg)))
                        .andExpect(status().isCreated())
                        .andReturn()
        );

        // 2. Provider creates clinic profile
        ServiceCentreRequest centreReq = new ServiceCentreRequest(
                "City Care Clinic",
                "Healthcare",
                "General physician & diagnostics",
                "42 MG Road",
                "Bengaluru",
                "9876543210",
                15,
                LocalTime.of(9, 0),
                LocalTime.of(12, 0)
        );
        MvcResult centreResult = mockMvc.perform(put("/api/provider/centre")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(centreReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approved").value(false))
                .andReturn();
        Long centreId = objectMapper.readTree(centreResult.getResponse().getContentAsString()).get("id").asLong();

        // 3. Admin logs in and approves clinic
        LoginRequest adminLogin = new LoginRequest("admin@queueflow.test", "TestAdminPassword123!");
        String adminToken = extractToken(
                mockMvc.perform(post("/api/auth/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(adminLogin)))
                        .andExpect(status().isOk())
                        .andReturn()
        );

        mockMvc.perform(patch("/api/admin/providers/" + centreId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("approved", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approved").value(true));

        // 4. Provider generates today's slots
        GenerateSlotsRequest genReq = new GenerateSlotsRequest(
                LocalDate.now(),
                LocalTime.of(9, 0),
                LocalTime.of(10, 0),
                30,
                1
        );
        MvcResult slotsResult = mockMvc.perform(post("/api/provider/slots/generate")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(genReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andReturn();
        Long firstSlotId = objectMapper.readTree(slotsResult.getResponse().getContentAsString()).get(0).get("id").asLong();

        // 5. Customer registers and books first slot
        RegisterRequest custReg = new RegisterRequest(
                "Bob Patient",
                "bob@patient.test",
                "Password123!",
                "9123456780",
                Role.CUSTOMER
        );
        String customerToken = extractToken(
                mockMvc.perform(post("/api/auth/register")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(custReg)))
                        .andExpect(status().isCreated())
                        .andReturn()
        );

        // Customer cannot access provider endpoints (RBAC check)
        mockMvc.perform(get("/api/provider/queue")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        BookAppointmentRequest bookReq = new BookAppointmentRequest(firstSlotId, "Fever checkup");
        mockMvc.perform(post("/api/appointments")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bookReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tokenNumber").value(1))
                .andExpect(jsonPath("$.status").value("BOOKED"));

        // 6. Provider calls next token -> Token #1 becomes SERVING
        mockMvc.perform(post("/api/provider/queue/next")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentlyServingToken").value(1));

        // 7. Provider calls next token again -> Token #1 completes
        mockMvc.perform(post("/api/provider/queue/next")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedCount").value(1));
    }

    @Test
    void concurrentBookingSameSlot_PreventsDoubleBookingWithOptimisticLocking() throws Exception {
        User provider = userRepository.save(User.builder()
                .fullName("Provider One")
                .email("p1@test.com")
                .passwordHash(passwordEncoder.encode("Password123!"))
                .role(Role.PROVIDER)
                .active(true)
                .build());

        ServiceCentre centre = serviceCentreRepository.save(ServiceCentre.builder()
                .owner(provider)
                .name("Concurrent Care")
                .category("Clinic")
                .address("10 Main St")
                .city("Pune")
                .avgServiceMinutes(15)
                .openTime(LocalTime.of(9, 0))
                .closeTime(LocalTime.of(17, 0))
                .approved(true)
                .active(true)
                .build());

        TimeSlot slot = timeSlotRepository.save(TimeSlot.builder()
                .serviceCentre(centre)
                .slotDate(LocalDate.now().plusDays(1))
                .startTime(LocalTime.of(10, 0))
                .endTime(LocalTime.of(10, 15))
                .maxCapacity(1)
                .bookedCount(0)
                .status(TimeSlot.SlotStatus.AVAILABLE)
                .build());

        User cust1 = userRepository.save(User.builder()
                .fullName("Customer One")
                .email("c1@test.com")
                .passwordHash(passwordEncoder.encode("Password123!"))
                .role(Role.CUSTOMER)
                .active(true)
                .build());

        User cust2 = userRepository.save(User.builder()
                .fullName("Customer Two")
                .email("c2@test.com")
                .passwordHash(passwordEncoder.encode("Password123!"))
                .role(Role.CUSTOMER)
                .active(true)
                .build());

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);

        List<Future<Boolean>> results = new ArrayList<>();
        for (Long customerId : List.of(cust1.getId(), cust2.getId())) {
            results.add(pool.submit(() -> {
                ready.countDown();
                go.await(5, TimeUnit.SECONDS);
                try {
                    appointmentService.bookAppointment(customerId, new BookAppointmentRequest(slot.getId(), null));
                    return true;
                } catch (Exception ex) {
                    return false;
                }
            }));
        }

        ready.await(5, TimeUnit.SECONDS);
        go.countDown();

        int successes = 0;
        for (Future<Boolean> f : results) {
            if (Boolean.TRUE.equals(f.get(10, TimeUnit.SECONDS))) {
                successes++;
            }
        }
        pool.shutdown();

        assertThat(successes).isEqualTo(1);
        assertThat(appointmentRepository.count()).isEqualTo(1);
    }

    @Test
    void providerQrCheckIn_MarksBookedAppointmentAsServing() throws Exception {
        // Register provider
        RegisterRequest providerReg = new RegisterRequest(
                "QR Test Clinic",
                "qr-provider@clinic.test",
                "Password123!",
                "9876500001",
                Role.PROVIDER
        );
        String providerToken = extractToken(
                mockMvc.perform(post("/api/auth/register")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(providerReg)))
                        .andExpect(status().isCreated())
                        .andReturn()
        );

        // Create & approve centre
        ServiceCentreRequest centreReq = new ServiceCentreRequest(
                "QR Care Centre",
                "Healthcare",
                "Walk-in & QR check-in",
                "10 Park Street",
                "Bengaluru",
                "9876500002",
                15,
                LocalTime.of(9, 0),
                LocalTime.of(12, 0)
        );
        MvcResult centreRes = mockMvc.perform(put("/api/provider/centre")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(centreReq)))
                .andExpect(status().isOk())
                .andReturn();
        Long centreId = objectMapper.readTree(centreRes.getResponse().getContentAsString()).get("id").asLong();

        LoginRequest adminLogin = new LoginRequest("admin@queueflow.test", "TestAdminPassword123!");
        String adminToken = extractToken(
                mockMvc.perform(post("/api/auth/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(adminLogin)))
                        .andExpect(status().isOk())
                        .andReturn()
        );
        mockMvc.perform(patch("/api/admin/providers/" + centreId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("approved", "true"))
                .andExpect(status().isOk());

        // Generate a slot for today
        LocalDate today = LocalDate.now();
        GenerateSlotsRequest genReq = new GenerateSlotsRequest(
                today, LocalTime.of(9, 0), LocalTime.of(10, 0), 30, 2
        );
        MvcResult slotsRes = mockMvc.perform(post("/api/provider/slots/generate")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(genReq)))
                .andExpect(status().isOk())
                .andReturn();
        Long slotId = objectMapper.readTree(slotsRes.getResponse().getContentAsString()).get(0).get("id").asLong();

        // Register customer & book appointment
        RegisterRequest custReg = new RegisterRequest(
                "QR Customer",
                "qr-cust@test.com",
                "Password123!",
                "9876500003",
                Role.CUSTOMER
        );
        String custToken = extractToken(
                mockMvc.perform(post("/api/auth/register")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(custReg)))
                        .andExpect(status().isCreated())
                        .andReturn()
        );
        MvcResult bookRes = mockMvc.perform(post("/api/appointments")
                        .header("Authorization", "Bearer " + custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new BookAppointmentRequest(slotId, "QR check-in test"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("BOOKED"))
                .andReturn();
        Long apptId = objectMapper.readTree(bookRes.getResponse().getContentAsString()).get("id").asLong();
        int tokenNum = objectMapper.readTree(bookRes.getResponse().getContentAsString()).get("tokenNumber").asInt();

        // Provider checks in using QR code payload QF:<id>:<token>
        String qrPayload = "QF:" + apptId + ":" + tokenNum;
        mockMvc.perform(post("/api/provider/queue/check-in")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CheckInRequest(qrPayload))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(apptId))
                .andExpect(jsonPath("$.tokenNumber").value(tokenNum))
                .andExpect(jsonPath("$.status").value("SERVING"));
    }

    private String extractToken(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }
}
