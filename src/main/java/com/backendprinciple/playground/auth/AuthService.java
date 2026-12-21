package com.backendprinciple.playground.auth;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.common.security.SecureTokens;
import com.backendprinciple.playground.user.Role;
import com.backendprinciple.playground.user.User;
import com.backendprinciple.playground.user.UserDto;
import com.backendprinciple.playground.user.UserRepository;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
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
    /** APP_ADMIN_EMAIL: becomes an admin once Google or GitHub confirms who owns it (or see AdminBootstrap). */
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
    public Session register(String email, String password, String displayName) {
        String normalized = User.normalizeEmail(email);
        if (users.existsByEmail(normalized)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        if (isAdminEmail(normalized)) {
            // We do not verify emails here, so anyone could type the owner's address and become admin.
            throw new ApiException(HttpStatus.FORBIDDEN, "reserved_email", "This email is reserved for the site owner. "
                    + "If that is you: use \"Continue with Google\" or GitHub, or set APP_ADMIN_PASSWORD on the server and log in with it.");
        }
        User user = new User(normalized, passwordEncoder.encode(password), displayName, Role.USER);
        users.save(user);
        return startSession(user);
    }

    private boolean isAdminEmail(String normalizedEmail) {
        return !adminEmail.isEmpty() && adminEmail.equals(normalizedEmail);
    }

    @Transactional
    public Session login(String email, String password) {
        Optional<User> found = users.findByEmail(User.normalizeEmail(email));
        // Always run one BCrypt comparison so response time does not reveal whether the email exists.
        String hash = found.map(User::getPasswordHash).orElse(dummyHash);
        boolean ok = passwordEncoder.matches(password, hash);
        if (found.isPresent() && !found.get().hasPassword()) {
            String provider = (found.get().getGoogleSubject() != null ? SocialProvider.GOOGLE : SocialProvider.GITHUB).label();
            throw ApiException.unauthorized("This account signs in with " + provider + " - use \"Continue with " + provider
                    + "\" (you can add a password later in Settings)");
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

    /** Called after Spring Security has verified Google's signed ID token. */
    @Transactional
    public Session loginWithGoogle(String subject, String email, boolean emailVerified, String name) {
        return loginWith(SocialProvider.GOOGLE, users.findByGoogleSubject(subject), subject, email, emailVerified, name);
    }

    /** Called with the address GitHub says is verified (see {@link GitHubUserService}). */
    @Transactional
    public Session loginWithGitHub(String subject, String email, boolean emailVerified, String name) {
        return loginWith(SocialProvider.GITHUB, users.findByGithubSubject(subject), subject, email, emailVerified, name);
    }

    /**
     * <ol>
     *   <li>Known Google or GitHub account (by its stable id) -> that user.</li>
     *   <li>Otherwise an existing account with the same verified email is linked. If nobody had proven to own that email
     *       before, its password is reset and its sessions are ended - see {@link User#link}.</li>
     *   <li>Otherwise a new account is created.</li>
     * </ol>
     */
    private Session loginWith(SocialProvider provider, Optional<User> known, String subject, String email, boolean emailVerified, String name) {
        if (!emailVerified || email == null || email.isBlank()) {
            throw ApiException.unauthorized("Your " + provider.label() + " account's email is not verified");
        }
        User user = known.orElse(null);
        if (user == null) {
            String normalized = User.normalizeEmail(email);
            user = users.findByEmail(normalized).orElse(null);
            if (user != null) {
                if (!user.emailProven()) {
                    refreshTokens.revokeAllForUser(user.getId());
                }
                user.link(provider, subject, unusablePasswordHash());
            } else {
                user = new User(normalized, unusablePasswordHash(), displayNameFor(name, normalized, provider), Role.USER);
                user.link(provider, subject, user.getPasswordHash());
                users.save(user);
            }
            if (isAdminEmail(normalized)) {
                user.setRole(Role.ADMIN); // the provider has verified that this person owns the address
            }
        }
        if (!user.isEnabled()) {
            throw ApiException.unauthorized("This account is disabled");
        }
        return startSession(user);
    }

    /** A BCrypt hash of 32 random bytes nobody knows - "no password" without a nullable column. */
    private String unusablePasswordHash() {
        return passwordEncoder.encode(SecureTokens.random());
    }

    private static String displayNameFor(String name, String email, SocialProvider provider) {
        String n = name == null || name.isBlank() ? email.substring(0, email.indexOf('@')) : name.strip();
        if (n.length() < 2) {
            n = n + " (" + provider.label() + ")";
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
