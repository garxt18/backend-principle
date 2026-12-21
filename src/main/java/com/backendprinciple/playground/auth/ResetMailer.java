package com.backendprinciple.playground.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/**
 * Sends the reset link. Any SMTP server works (Gmail with an app password, Brevo, Resend, Mailtrap...).
 * Without {@code spring.mail.host} we log the link, which is all you need on localhost.
 */
@Component
public class ResetMailer {

    private static final Logger log = LoggerFactory.getLogger(ResetMailer.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final PasswordResetProperties props;
    private final boolean configured;

    /** @param mailHost docker compose passes an empty SPRING_MAIL_HOST when it is not set: that means "no SMTP" too */
    public ResetMailer(ObjectProvider<JavaMailSender> mailSender, PasswordResetProperties props,
                       @Value("${spring.mail.host:}") String mailHost) {
        this.mailSender = mailSender;
        this.configured = !mailHost.isBlank();
        this.props = props;
    }

    /** Runs in the background: an SMTP server can take seconds, and the wait would reveal which emails have accounts. */
    @Async
    public void sendResetLink(String to, String displayName, String link) {
        JavaMailSender sender = configured ? mailSender.getIfAvailable() : null;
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
