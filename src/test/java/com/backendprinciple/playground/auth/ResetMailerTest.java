package com.backendprinciple.playground.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

class ResetMailerTest {

    private final JavaMailSender smtp = mock(JavaMailSender.class);

    private ResetMailer mailer(String host) {
        @SuppressWarnings("unchecked")
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(smtp);
        return new ResetMailer(provider, new PasswordResetProperties(null, "", "hello@example.com"), host);
    }

    /** Docker compose sets SPRING_MAIL_HOST="" and Spring Boot then still creates a sender that cannot work. */
    @Test
    void anEmptyMailHostMeansTheLinkIsLoggedNotSent() {
        mailer("").sendResetLink("a@example.com", "Asha", "http://localhost:8080/reset-password?token=t");
        verify(smtp, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void withAMailHostTheLinkIsEmailed() {
        mailer("smtp.example.com").sendResetLink("a@example.com", "Asha", "https://x.example/reset-password?token=t");
        ArgumentCaptor<SimpleMailMessage> mail = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(smtp).send(mail.capture());
        assertThat(mail.getValue().getText()).contains("https://x.example/reset-password?token=t").contains("30 minutes");
    }
}
