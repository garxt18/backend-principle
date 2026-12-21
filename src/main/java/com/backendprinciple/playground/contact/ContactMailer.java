package com.backendprinciple.playground.contact;

import com.backendprinciple.playground.auth.PasswordResetProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/** Forwards a visitor's message to the owner. Without an SMTP server the message only waits on the admin page. */
@Component
public class ContactMailer {

    private static final Logger log = LoggerFactory.getLogger(ContactMailer.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final PasswordResetProperties mail;
    private final boolean configured;
    private final String adminEmail;

    public ContactMailer(ObjectProvider<JavaMailSender> mailSender, PasswordResetProperties mail,
                         @Value("${spring.mail.host:}") String mailHost, @Value("${app.admin.email:}") String adminEmail) {
        this.mailSender = mailSender;
        this.mail = mail;
        this.configured = !mailHost.isBlank();
        this.adminEmail = adminEmail;
    }

    /** Runs in the background, so the visitor does not wait for the mail server. */
    @Async
    public void tellOwner(String ownerEmail, String name, String email, String text) {
        String to = ownerEmail != null ? ownerEmail : adminEmail;
        JavaMailSender sender = configured && !to.isBlank() ? mailSender.getIfAvailable() : null;
        if (sender == null) {
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        if (mail.mailFrom() != null && !mail.mailFrom().isBlank()) {
            message.setFrom(mail.mailFrom().strip());
        }
        message.setTo(to);
        message.setReplyTo(email); // "Reply" answers the visitor
        // A line break in a subject could add headers of its own.
        message.setSubject("Backend Playground: message from " + name.replaceAll("\\p{Cntrl}", " "));
        message.setText("%s <%s> wrote:\n\n%s\n".formatted(name, email, text));
        try {
            sender.send(message);
        } catch (MailException e) {
            log.error("Could not forward a contact message, it is on the admin page: {}", e.getMessage());
        }
    }
}
