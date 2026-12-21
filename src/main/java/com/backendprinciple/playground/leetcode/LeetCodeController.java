package com.backendprinciple.playground.leetcode;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.common.security.AuthUser;
import com.backendprinciple.playground.common.security.CurrentUser;
import com.backendprinciple.playground.user.UserService;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.Duration;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The LeetCode card on the home page: link a public profile by its name and see its submissions day by day. */
@RestController
@RequestMapping("/api/me/leetcode")
public class LeetCodeController {

    private final LeetCodeClient leetCode;
    private final UserService users;
    /** New submissions show up within two minutes, and LeetCode is asked at most that often per profile. */
    private final Cache<String, LeetCodeClient.Profile> recent = Caffeine.newBuilder()
            .maximumSize(500).expireAfterWrite(Duration.ofMinutes(2)).build();

    public LeetCodeController(LeetCodeClient leetCode, UserService users) {
        this.leetCode = leetCode;
        this.users = users;
    }

    /** Accepts the name or the whole profile address. */
    public record LinkBody(@NotNull @Pattern(regexp = "[A-Za-z0-9_.-]{1,40}",
            message = "Use the name from your profile address: leetcode.com/u/name") String username) {
        public LinkBody {
            username = username == null ? null : username.strip()
                    .replaceFirst("^(?:https?://)?(?:www\\.)?leetcode\\.com/(?:u/)?", "").replaceFirst("/+$", "");
        }
    }

    /** 204 = no profile linked yet. */
    @GetMapping
    public ResponseEntity<LeetCodeClient.Profile> mine(@CurrentUser AuthUser me) {
        String username = users.get(me.id()).getLeetcodeUsername();
        return username == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(profile(username));
    }

    @PutMapping
    public LeetCodeClient.Profile link(@CurrentUser AuthUser me, @Valid @RequestBody LinkBody body) {
        LeetCodeClient.Profile profile = profile(body.username()); // only a name that exists is saved
        users.linkLeetCode(me.id(), profile.username());
        return profile;
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unlink(@CurrentUser AuthUser me) {
        users.linkLeetCode(me.id(), null);
    }

    private LeetCodeClient.Profile profile(String username) {
        LeetCodeClient.Profile profile = recent.get(username.toLowerCase(Locale.ROOT), name -> leetCode.read(username).orElse(null));
        if (profile == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "leetcode_not_found", "LeetCode has no public profile called \"" + username + "\".");
        }
        return profile;
    }
}
