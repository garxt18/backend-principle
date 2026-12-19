package com.backendprinciple.playground.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Sends the reset link. Spring Boot only creates a {@link JavaMailSender} when {@code spring.mail.host} is set
 * (any SMTP server works: Gmail with an app password, Brevo, Resend, Mailtrap...). Without one we log the link,
 * which is all you need on localhost.
 */
@Component
public class ResetMailer {

    private static final Logger log = LoggerFactory.getLogger(ResetMailer.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final PasswordResetProperties props;

    public ResetMailer(ObjectProvider<JavaMailSender> mailSender, PasswordResetProperties props) {
        this.mailSender = mailSender;
        this.props = props;
    }

    public void sendResetLink(String to, String displayName, String link) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            log.warn("No SMTP server configured (SPRING_MAIL_HOST) - password reset link for {}: {}", to, link);
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        if (props.mailFrom() != null && !props.mailFrom().isBlank()) {
            message.setFrom(props.mailFrom().strip());
        }
        message.setTo(to);
        message.setSubject("Reset your Backend Playground password");
        message.setText("""
                Hi %s,

                Someone (hopefully you) asked to reset the password of your Backend Playground account.
                Open this link to choose a new password. It works once and expires in %d minutes:

                %s

                If you did not ask for this, ignore this email - your password stays the same.
                """.formatted(displayName, props.linkTtl().toMinutes(), link));
        try {
            sender.send(message);
        } catch (MailException e) {
            // Never tell the caller: the response must look the same whether or not the email exists.
            log.error("Could not send the password reset email: {}", e.getMessage());
        }
    }
}
