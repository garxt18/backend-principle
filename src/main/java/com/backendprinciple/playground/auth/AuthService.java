package com.backendprinciple.playground.auth;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.user.PreferredLanguage;
import com.backendprinciple.playground.user.Role;
import com.backendprinciple.playground.user.User;
import com.backendprinciple.playground.user.UserDto;
import com.backendprinciple.playground.user.UserRepository;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final RefreshTokenService refreshTokens;
    /** Hash of a random string: used to spend the same CPU time when the email does not exist. */
    private final String dummyHash;
    /** APP_ADMIN_EMAIL: the one address that becomes an admin, however it signs up (email or Google). */
    private final String adminEmail;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder,
                       TokenService tokenService, RefreshTokenService refreshTokens,
                       @Value("${app.admin.email:}") String adminEmail) {
        this.adminEmail = adminEmail == null || adminEmail.isBlank() ? "" : User.normalizeEmail(adminEmail);
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.refreshTokens = refreshTokens;
        this.dummyHash = passwordEncoder.encode("timing-attack-padding");
    }

    /** Everything the controller needs to build the response and the refresh cookie. */
    public record Session(String accessToken, long expiresIn, String refreshToken, UserDto user) {
    }

    @Transactional
    public Session register(String email, String password, String displayName, PreferredLanguage language) {
        String normalized = User.normalizeEmail(email);
        if (users.existsByEmail(normalized)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        User user = new User(normalized, passwordEncoder.encode(password), displayName, roleFor(normalized));
        if (language != null) {
            user.setPreferredLanguage(language);
        }
        users.save(user);
        return startSession(user);
    }

    /** Everyone signs up as USER, except the address configured in APP_ADMIN_EMAIL. */
    private Role roleFor(String normalizedEmail) {
        return !adminEmail.isEmpty() && adminEmail.equals(normalizedEmail) ? Role.ADMIN : Role.USER;
    }

    @Transactional
    public Session login(String email, String password) {
        Optional<User> found = users.findByEmail(User.normalizeEmail(email));
        // Always run one BCrypt comparison so response time does not reveal whether the email exists.
        String hash = found.map(User::getPasswordHash).orElse(dummyHash);
        boolean ok = passwordEncoder.matches(password, hash);
        if (found.isPresent() && !found.get().hasPassword()) {
            throw ApiException.unauthorized("This account signs in with Google - use \"Continue with Google\" "
                    + "(you can add a password later in Settings)");
        }
        if (found.isEmpty() || !ok) {
            throw ApiException.unauthorized("Invalid email or password");
        }
        User user = found.get();
        if (!user.isEnabled()) {
            throw ApiException.unauthorized("This account is disabled");
        }
        return startSession(user);
    }

    /**
     * "Continue with Google": called after Spring Security has verified Google's signed ID token.
     * <ol>
     *   <li>Known Google account (by its stable "sub") -> that user.</li>
     *   <li>Otherwise an existing account with the same (Google-verified) email is linked. Its password is
     *       reset and its sessions are ended - see {@link User#linkGoogle}.</li>
     *   <li>Otherwise a new account is created.</li>
     * </ol>
     */
    @Transactional
    public Session loginWithGoogle(String subject, String email, boolean emailVerified, String name) {
        if (!emailVerified || email == null || email.isBlank()) {
            throw ApiException.unauthorized("Your Google account's email is not verified");
        }
        User user = users.findByGoogleSubject(subject).orElse(null);
        if (user == null) {
            String normalized = User.normalizeEmail(email);
            user = users.findByEmail(normalized).orElse(null);
            if (user != null) {
                user.linkGoogle(subject, unusablePasswordHash());
                refreshTokens.revokeAllForUser(user.getId());
            } else {
                user = new User(normalized, unusablePasswordHash(), displayNameFor(name, normalized), roleFor(normalized));
                user.linkGoogle(subject, user.getPasswordHash());
                users.save(user);
            }
        }
        if (!user.isEnabled()) {
            throw ApiException.unauthorized("This account is disabled");
        }
        return startSession(user);
    }

    /** A BCrypt hash of 32 random bytes nobody knows - "no password" without a nullable column. */
    private String unusablePasswordHash() {
        byte[] random = new byte[32];
        new java.security.SecureRandom().nextBytes(random);
        return passwordEncoder.encode(java.util.HexFormat.of().formatHex(random));
    }

    private static String displayNameFor(String name, String email) {
        String n = name == null || name.isBlank() ? email.substring(0, email.indexOf('@')) : name.strip();
        if (n.length() < 2) {
            n = n + " (Google)";
        }
        return n.length() > 80 ? n.substring(0, 80) : n;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Session refresh(String rawRefreshToken) {
        RefreshTokenService.Issued rotated = refreshTokens.rotate(rawRefreshToken);
        User user = users.findById(rotated.userId())
                .filter(User::isEnabled)
                .orElseThrow(() -> ApiException.unauthorized("Session expired - please log in again"));
        return new Session(tokenService.issueAccessToken(user), tokenService.accessTokenTtlSeconds(),
                rotated.rawToken(), UserDto.from(user));
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokens.revoke(rawRefreshToken);
    }

    private Session startSession(User user) {
        RefreshTokenService.Issued refresh = refreshTokens.issueNewFamily(user.getId());
        return new Session(tokenService.issueAccessToken(user), tokenService.accessTokenTtlSeconds(),
                refresh.rawToken(), UserDto.from(user));
    }
}
