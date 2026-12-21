package com.backendprinciple.playground.lab;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.common.security.SecureTokens;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Read-only sharing with friends. The owner creates a link with a long random token; a logged-in friend who opens it
 * is added as a reader. Switching sharing off deletes the token and removes every reader at once.
 */
@Service
public class LabShareService {

    private final LabProjectRepository projects;
    private final LabProjectShareRepository shares;
    private final Clock clock;

    public LabShareService(LabProjectRepository projects, LabProjectShareRepository shares, Clock clock) {
        this.projects = projects;
        this.shares = shares;
        this.clock = clock;
    }

    /** @param token null while the project is private */
    public record ShareState(String token, List<String> readers) {
    }

    public record Joined(UUID projectId) {
    }

    @Transactional(readOnly = true)
    public ShareState state(UUID ownerId, UUID projectId) {
        LabProject p = own(ownerId, projectId);
        return new ShareState(p.getShareToken(), p.getShareToken() == null ? List.of() : shares.namesOfReaders(projectId));
    }

    @Transactional
    public ShareState start(UUID ownerId, UUID projectId) {
        LabProject p = own(ownerId, projectId);
        if (p.getShareToken() == null) {
            p.setShareToken(SecureTokens.random());
        }
        return new ShareState(p.getShareToken(), shares.namesOfReaders(projectId));
    }

    @Transactional
    public void stop(UUID ownerId, UUID projectId) {
        own(ownerId, projectId).setShareToken(null);
        shares.deleteForProject(projectId);
    }

    @Transactional
    public Joined join(UUID userId, String token) {
        LabProject p = projects.findByShareToken(token)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "share_not_found",
                        "This share link does not work any more. Ask your friend for a new one."));
        if (!userId.equals(p.getOwnerId()) && !shares.existsByProjectIdAndUserId(p.getId(), userId)) {
            shares.save(new LabProjectShare(p.getId(), userId, clock.instant()));
        }
        return new Joined(p.getId());
    }

    /** A reader takes a shared project off their own list. */
    @Transactional
    public void leave(UUID userId, UUID projectId) {
        shares.deleteForReader(projectId, userId);
    }

    private LabProject own(UUID ownerId, UUID projectId) {
        return projects.findById(projectId).filter(p -> ownerId.equals(p.getOwnerId()))
                .orElseThrow(() -> ApiException.notFound("Project"));
    }
}
