package com.backendprinciple.playground.user;

import com.backendprinciple.playground.auth.SocialProvider;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Entity
@Table(name = "users")
public class User {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 254)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "display_name", nullable = false, length = 80)
    private String displayName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    @Column(nullable = false)
    private boolean enabled = true;

    /** OpenID Connect "sub" of the linked Google account (null = not linked). */
    @Column(name = "google_subject", unique = true)
    private String googleSubject;

    /** GitHub's numeric account id (null = not linked). */
    @Column(name = "github_subject", unique = true)
    private String githubSubject;

    /** "face:42" (drawn by the site), a small data:image/... picture, or null. */
    @Column(columnDefinition = "text")
    private String avatar;

    @Column(name = "leetcode_username", length = 40)
    private String leetcodeUsername;

    /** false = signs in with Google or GitHub only, until a password is set in Settings. */
    @Column(name = "has_password", nullable = false)
    private boolean hasPassword = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Optimistic locking: two concurrent edits cannot silently overwrite each other. */
    @Version
    private long version;

    protected User() {
        // for JPA
    }

    public User(String email, String passwordHash, String displayName, Role role) {
        this.id = UUID.randomUUID();
        this.email = normalizeEmail(email);
        this.passwordHash = passwordHash;
        this.displayName = displayName.strip();
        this.role = role;
    }

    public static String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getDisplayName() { return displayName; }
    public Role getRole() { return role; }
    public boolean isEnabled() { return enabled; }
    public Instant getCreatedAt() { return createdAt; }

    public String getGoogleSubject() { return googleSubject; }
    public String getGithubSubject() { return githubSubject; }
    public String getAvatar() { return avatar; }
    public String getLeetcodeUsername() { return leetcodeUsername; }

    /** Google or GitHub has confirmed that this person owns the email address. */
    public boolean emailProven() { return googleSubject != null || githubSubject != null; }
    public boolean hasPassword() { return hasPassword; }

    public void changePassword(String newHash) {
        this.passwordHash = newHash;
        this.hasPassword = true;
    }

    /**
     * Links a Google or GitHub account. The first one replaces the password with {@code unusableHash}: this app never
     * verified the email of a password account, so whoever typed it first must not keep access once somebody proves to
     * own it. A second one leaves the password alone, because by then its proven owner has set it.
     */
    public void link(SocialProvider provider, String subject, String unusableHash) {
        if (!emailProven()) {
            this.passwordHash = unusableHash;
            this.hasPassword = false;
        }
        switch (provider) {
            case GOOGLE -> this.googleSubject = subject;
            case GITHUB -> this.githubSubject = subject;
        }
    }

    public void setAvatar(String avatar) { this.avatar = avatar; }
    public void setLeetcodeUsername(String username) { this.leetcodeUsername = username; }
    public void rename(String displayName) { this.displayName = displayName.strip(); }
    public void setRole(Role role) { this.role = role; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
}
