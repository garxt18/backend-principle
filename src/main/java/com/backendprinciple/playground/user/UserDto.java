package com.backendprinciple.playground.user;

import java.time.Instant;
import java.util.UUID;

/** What the API exposes about a user. The entity (with its password hash) never leaves the service layer. */
public record UserDto(UUID id, String email, String displayName, Role role,
                      boolean enabled, Instant createdAt, boolean hasPassword,
                      boolean googleLinked, boolean githubLinked, String avatar) {

    public static UserDto from(User u) {
        return new UserDto(u.getId(), u.getEmail(), u.getDisplayName(), u.getRole(),
                u.isEnabled(), u.getCreatedAt(), u.hasPassword(), u.getGoogleSubject() != null, u.getGithubSubject() != null,
                u.getAvatar());
    }

    /** For lists: a page of users should not carry everybody's picture. */
    public UserDto withoutAvatar() {
        return new UserDto(id, email, displayName, role, enabled, createdAt, hasPassword, googleLinked, githubLinked, null);
    }
}
