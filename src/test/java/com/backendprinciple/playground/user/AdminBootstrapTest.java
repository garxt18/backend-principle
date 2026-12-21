package com.backendprinciple.playground.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.backendprinciple.playground.auth.RefreshTokenService;
import com.backendprinciple.playground.auth.SocialProvider;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

class AdminBootstrapTest {

    private static final String EMAIL = "owner@example.com";

    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final RefreshTokenService sessions = mock(RefreshTokenService.class);

    @BeforeEach
    void setUp() {
        when(encoder.encode(anyString())).thenAnswer(i -> "hash:" + i.getArgument(0));
    }

    private User existing() {
        User user = new User(EMAIL, "hash:squatter", "Someone", Role.USER);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        return user;
    }

    private void start(String password) {
        new AdminBootstrap(users, encoder, sessions, EMAIL, password).run(null);
    }

    @Test
    void anUnprovenPasswordAccountIsNotPromoted() {
        User squatter = existing();
        start("");
        assertThat(squatter.getRole()).isEqualTo(Role.USER);
    }

    @Test
    void theServerPasswordTakesTheAccountBackFromWhoeverRegisteredIt() {
        User squatter = existing();
        start("a-long-admin-password");
        assertThat(squatter.getRole()).isEqualTo(Role.ADMIN);
        assertThat(squatter.getPasswordHash()).isEqualTo("hash:a-long-admin-password");
        verify(sessions).revokeAllForUser(squatter.getId());
    }

    @Test
    void aGoogleAccountIsPromotedAndKeepsItsLogin() {
        User owner = existing();
        owner.link(SocialProvider.GOOGLE, "google-sub", "hash:unusable");
        start("");
        assertThat(owner.getRole()).isEqualTo(Role.ADMIN);
        assertThat(owner.getPasswordHash()).isEqualTo("hash:unusable");
    }

    @Test
    void anExistingAdminIsLeftAlone() {
        User admin = existing();
        admin.setRole(Role.ADMIN);
        start("a-long-admin-password");
        assertThat(admin.getPasswordHash()).isEqualTo("hash:squatter");
    }

    @Test
    void passwordsThatAreTooShortOrTooLongForBcryptAreRefused() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());
        start("short");
        start("x".repeat(73));
        verify(users, never()).save(any());
    }
}
