package com.queueflow.service;

import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailNotificationService {

    private final ObjectProvider<JavaMailSender> mailSenderProvider;

    @Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${app.mail.from:no-reply@queueflow.local}")
    private String fromAddress;

    @Value("${app.mail.from-name:QueueFlow}")
    private String fromName;

    @Async("notificationExecutor")
    public void sendBookingConfirmation(
            String toEmail,
            String customerName,
            String centreName,
            String centreAddress,
            LocalDate appointmentDate,
            LocalTime startTime,
            LocalTime endTime,
            Integer tokenNumber,
            Long appointmentId
    ) {
        String checkInCode = formatCheckInCode(appointmentId, tokenNumber);
        String subject = "Booking Confirmed — Token #" + tokenNumber + " at " + centreName;
        String body = String.format(
                "Hi %s,%n%n" +
                        "Your appointment at %s is confirmed!%n%n" +
                        "• Token Number: #%d%n" +
                        "• Check-in Code: %s%n" +
                        "• Date: %s%n" +
                        "• Slot: %s – %s%n" +
                        "• Address: %s%n%n" +
                        "Show your QR code or check-in code (%s) at the counter when you arrive.%n%n" +
                        "— QueueFlow",
                customerName,
                centreName,
                tokenNumber,
                checkInCode,
                appointmentDate,
                startTime,
                endTime,
                centreAddress,
                checkInCode
        );
        sendSafe(toEmail, subject, body);
    }

    @Async("notificationExecutor")
    public void sendTurnApproaching(
            String toEmail,
            String customerName,
            String centreName,
            LocalDate appointmentDate,
            Integer tokenNumber,
            int tokensAway
    ) {
        String subject = "Turn Approaching — Token #" + tokenNumber + " is " + tokensAway + " away";
        String body = String.format(
                "Hi %s,%n%n" +
                        "Heads up! Your turn at %s (%s) is approaching.%n%n" +
                        "• Your Token: #%d%n" +
                        "• Tokens Away: %d%n%n" +
                        "Please make your way to the counter and have your QR code ready for quick check-in.%n%n" +
                        "— QueueFlow",
                customerName,
                centreName,
                appointmentDate,
                tokenNumber,
                tokensAway
        );
        sendSafe(toEmail, subject, body);
    }

    @Async("notificationExecutor")
    public void sendBookingCancelled(
            String toEmail,
            String customerName,
            String centreName,
            LocalDate appointmentDate,
            LocalTime startTime,
            LocalTime endTime,
            Integer tokenNumber,
            String cancelledBy
    ) {
        String subject = "Appointment Cancelled — Token #" + tokenNumber + " at " + centreName;
        String body = String.format(
                "Hi %s,%n%n" +
                        "Your appointment at %s has been cancelled (%s).%n%n" +
                        "• Token Number: #%d%n" +
                        "• Date: %s%n" +
                        "• Slot: %s – %s%n%n" +
                        "If this was unexpected or you would like to reschedule, please visit QueueFlow to book a new slot.%n%n" +
                        "— QueueFlow",
                customerName,
                centreName,
                cancelledBy,
                tokenNumber,
                appointmentDate,
                startTime,
                endTime
        );
        sendSafe(toEmail, subject, body);
    }

    public static String formatCheckInCode(Long appointmentId, Integer tokenNumber) {
        return "QF:" + appointmentId + ":" + tokenNumber;
    }

    private void sendSafe(String toEmail, String subject, String body) {
        if (toEmail == null || toEmail.isBlank()) {
            return;
        }
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (!mailEnabled || mailHost == null || mailHost.isBlank() || mailSender == null) {
            log.info("[QueueFlow Email (dry-run)] To: {} | Subject: {}", toEmail, subject);
            return;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
            helper.setFrom(fromAddress, fromName);
            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(body, false);
            mailSender.send(message);
            log.info("[QueueFlow Email] Sent '{}' to {}", subject, toEmail);
        } catch (Exception ex) {
            // Never propagate email errors to the caller/transaction
            log.warn("[QueueFlow Email] Failed to send '{}' to {}: {}", subject, toEmail, ex.getMessage());
        }
    }
}
