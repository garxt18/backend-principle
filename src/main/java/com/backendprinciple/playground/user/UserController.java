package com.backendprinciple.playground.user;

import com.backendprinciple.playground.auth.RefreshTokenService;
import com.backendprinciple.playground.common.security.AuthUser;
import com.backendprinciple.playground.common.security.CurrentUser;
import com.backendprinciple.playground.common.validation.ValidPassword;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
public class UserController {

    private final UserService userService;
    private final RefreshTokenService refreshTokens;

    public UserController(UserService userService, RefreshTokenService refreshTokens) {
        this.userService = userService;
        this.refreshTokens = refreshTokens;
    }

    public record UpdateProfileRequest(@Size(min = 2, max = 80) String displayName) {
        public UpdateProfileRequest {
            displayName = displayName == null ? null : displayName.strip(); // before @Size counts the characters
        }
    }

    /** currentPassword may be empty only for Google- or GitHub-only accounts setting their first password. */
    public record ChangePasswordRequest(String currentPassword,
                                        @ValidPassword String newPassword) {
    }

    @GetMapping
    public UserDto me(@CurrentUser AuthUser me) {
        return UserDto.from(userService.get(me.id()));
    }

    @PatchMapping
    public UserDto update(@CurrentUser AuthUser me, @Valid @RequestBody UpdateProfileRequest req) {
        return UserDto.from(userService.updateProfile(me.id(), req));
    }

    /** A drawn face or a picture the browser has already made small; null removes it. */
    public record AvatarRequest(
            @Size(max = 100_000, message = "This picture is too large")
            @Pattern(regexp = "face:\\d{1,9}|data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]++={0,2}", message = "Use a PNG, JPEG or WebP picture")
            String avatar) {
    }

    @PutMapping("/avatar")
    public UserDto changeAvatar(@CurrentUser AuthUser me, @Valid @RequestBody AvatarRequest req) {
        return UserDto.from(userService.changeAvatar(me.id(), req.avatar()));
    }

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@CurrentUser AuthUser me, @Valid @RequestBody ChangePasswordRequest req) {
        userService.changePassword(me.id(), req.currentPassword(), req.newPassword());
        // A password change should log out every other device.
        refreshTokens.revokeAllForUser(me.id());
    }
}
